import type { PluginClientContext, PluginTimelineItemProps } from "@getpaseo/plugin/client";
import { Markdown } from "@getpaseo/plugin/client/ui";
import { Platform, View } from "react-native";
import { z } from "zod";
import { hasRtl, isMostlyRtl } from "./client/direction";
import { installRtlMarks, RTL_ROOT_TEST_ID } from "./client/web";

const KIND = "rtl-message";
const schema = z.object({ text: z.string() });

function RtlMessage({ item }: PluginTimelineItemProps<z.infer<typeof schema>>) {
  return (
    <View testID={RTL_ROOT_TEST_ID} style={{ direction: "rtl" }}>
      <Markdown>{item.data.text}</Markdown>
    </View>
  );
}

/** iOS and Android have no stylesheet: a mostly right-to-left reply is drawn again inside a right-to-left container. */
function contributeNative(client: PluginClientContext) {
  return [
    client.addTimelineRenderer({ kind: KIND, version: 1, schema, Component: RtlMessage }),
    client.addTimelineTransformer({
      id: "rtl-assistant",
      query: { itemType: "assistant_message" },
      transform({ item }) {
        if (!isMostlyRtl(item.text)) return undefined;
        return { items: [{ type: "plugin", kind: KIND, version: 1, data: { text: item.text } }] };
      },
    }),
  ];
}

/** Web and desktop: no row is replaced. The transformers only tell that right-to-left text arrived or grew. */
function contributeWeb(client: PluginClientContext) {
  const marks = installRtlMarks();
  const notice = (text: string) => {
    if (hasRtl(text)) marks.follow();
    return undefined;
  };
  return [
    marks.remove,
    client.addTimelineTransformer({ id: "rtl-reply-text", query: { itemType: "assistant_message" }, transform: ({ item }) => notice(item.text) }),
    client.addTimelineTransformer({ id: "rtl-your-text", query: { itemType: "user_message" }, transform: ({ item }) => notice(item.text) }),
  ];
}

export default function contribute(client: PluginClientContext) {
  const removers = Platform.OS === "web" ? contributeWeb(client) : contributeNative(client);
  return () => removers.forEach((remove) => remove());
}
