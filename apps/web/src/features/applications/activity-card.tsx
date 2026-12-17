// What has happened to a sent application, as each who reads it is shown it.
import type { Application } from "@travelkind/core";
import { Timeline } from "@/ui/timeline";
import { Card } from "@/ui/workspace/card";
import { applicationActivity, type ActivityWords } from "./activity";

type Props = Readonly<{
  application: Application;
  words: ActivityWords & Readonly<{ title: string }>;
}>;

export const ActivityCard = ({ application, words }: Props) => (
  <Card title={words.title}>
    <Timeline entries={applicationActivity(application, words)} />
  </Card>
);
