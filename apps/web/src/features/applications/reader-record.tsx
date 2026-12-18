// What stands beside an application for one who reads another's: how to reach the
// Volunteer, where they may, what the Host told them, and what has happened.
import type { Application, Contact } from "@travelkind/core";
import { ActivityCard } from "./activity-card";
import { ContactCard } from "./contact-card";
import { DecisionMessage } from "./decision-message";

type Props = Readonly<{
  application: Application;
  contact?: Contact;
  words: Readonly<{
    contact: Parameters<typeof ContactCard>[0]["words"];
    decided: string;
    activity: Parameters<typeof ActivityCard>[0]["words"];
  }>;
}>;

export function ReaderRecord({ application, contact, words }: Props) {
  return (
    <>
      {contact && <ContactCard email={contact.email} words={words.contact} />}
      {application.decisionMessage && (
        <DecisionMessage title={words.decided} message={application.decisionMessage} />
      )}
      <ActivityCard application={application} words={words.activity} />
    </>
  );
}
