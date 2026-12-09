// Narrows the queue to one status. A form that asks by address, so that it works
// without scripts and the choice is kept in the address.
import { QUEUED_STATUSES, type PlacementStatus } from "@travelkind/core";
import { placementsCopy } from "@/features/placements/copy";
import { routes } from "@/features/site/routes";
import { SECONDARY_STYLE } from "@/ui/action-style";
import { reviewCopy } from "./copy";

const { filter } = reviewCopy;

export function QueueFilter({ status }: Readonly<{ status?: PlacementStatus }>) {
  return (
    <form
      action={routes.adminPlacements}
      method="get"
      className="mb-5 flex flex-wrap items-end gap-3"
    >
      <label className="grid gap-1 text-caption font-semibold">
        {filter.label}
        <select
          name="status"
          defaultValue={status ?? ""}
          className="tap-target rounded-control border border-field bg-raised px-3 text-small font-normal"
        >
          <option value="">{filter.all}</option>
          {QUEUED_STATUSES.map((each) => (
            <option key={each} value={each}>
              {placementsCopy.statuses[each]}
            </option>
          ))}
        </select>
      </label>
      <button type="submit" className={SECONDARY_STYLE}>
        {filter.apply}
      </button>
    </form>
  );
}
