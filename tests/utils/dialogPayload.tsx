import { render } from "@testing-library/react";

import { activityDialogHandle } from "@/modules/planner/components/ActivityDialog/ActivityDialog";
import { Dialog } from "@/ui/components/overlays";

/** Stands in for the activity dialog, and shows what it was opened with. */
export function renderDialogPayload() {
  render(
    <Dialog handle={activityDialogHandle}>
      {({ payload }) => (
        <output aria-label="Dialog payload">
          {payload && ("dayId" in payload ? payload.dayId : payload.activityId)}
        </output>
      )}
    </Dialog>
  );
}
