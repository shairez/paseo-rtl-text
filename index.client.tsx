import type { PluginClientContext, PluginTimelineItemProps } from "@getpaseo/plugin/client";
import { Markdown } from "@getpaseo/plugin/client/ui";
import { View } from "react-native";
import { z } from "zod";
import { isMostlyRtl } from "./client/direction";
import { installRtlStyles, RTL_ROOT_TEST_ID } from "./client/web";

const KIND = "rtl-message";
const schema = z.object({ text: z.string() });

function RtlMessage({ item }: PluginTimelineItemProps<z.infer<typeof schema>>) {
  return (
    <View testID={RTL_ROOT_TEST_ID} style={{ direction: "rtl" }}>
      <Markdown>{item.data.text}</Markdown>
    </View>
  );
}

export default function contribute(client: PluginClientContext) {
  const removers = [
    installRtlStyles(),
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
  return () => removers.forEach((remove) => remove());
}
