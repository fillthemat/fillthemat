import type { AssistantContext } from "../context";
import { prepareBooking } from "./prepare-booking";
import { requestContact } from "./request-contact";

/**
 * The assistant's model-facing tool names, in one place. Trial offerings and
 * open trial occurrences are in the instructions, so tools only act.
 */
export function assistantTools(ctx: AssistantContext) {
  return {
    prepare_booking: prepareBooking(ctx),
    request_contact: requestContact(ctx),
  };
}
