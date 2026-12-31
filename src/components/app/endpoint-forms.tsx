"use client";

import { useActionState, useState } from "react";

import {
  createEndpointAction,
  renameEndpointAction,
  setEndpointArchivedAction,
  setThankYouUrlAction,
} from "@/actions/endpoints";
import { idleFormState } from "@/actions/form-state";
import { Field, FormMessage, SubmitButton } from "@/components/app/forms";

/**
 * The three things you can do to an endpoint.
 *
 * Every one posts the workspace **slug**, never its id — the action re-derives
 * the workspace from the slug and the session, so a hidden field here is not
 * load-bearing for access control. What it is responsible for is saying what
 * happened afterwards.
 */

/**
 * Create.
 *
 * A name and nothing else. The public ID is generated, the schema is optional and
 * arrives later, and asking for either up front would make an endpoint feel like
 * a form you have to design before you can receive anything — which is exactly
 * the thing this product does not require.
 */
export function CreateEndpointForm({ slug }: { slug: string }) {
  const [state, action] = useActionState(createEndpointAction, idleFormState);

  return (
    <form action={action} noValidate>
      <input type="hidden" name="slug" value={slug} />

      {/* items-end would align the button to the bottom of the whole stack —
          label, input AND hint — which parks it below the input it belongs to.
          Aligning to the top and offsetting by the label's own height puts the
          button on the input's row, where it reads as part of the same control. */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="flex-1">
          <Field
            label="Endpoint name"
            name="name"
            placeholder="Demo request form"
            autoComplete="off"
            required
            invalid={state.status === "error"}
            hint="Just for you — it’s what you’ll pick out in the inbox. You can change it later."
          />
        </div>
        {/* 31px = the label's 20px line + the input's 8px margin + 3px to
            centre a 44px button against the input's 46px bordered box. */}
        <div className="sm:mt-[31px]">
          <SubmitButton pendingLabel="Creating…">Create endpoint</SubmitButton>
        </div>
      </div>

      <FormMessage state={state} />
    </form>
  );
}

export function RenameEndpointForm({
  slug,
  publicId,
  name,
}: {
  slug: string;
  publicId: string;
  name: string;
}) {
  const [state, action] = useActionState(renameEndpointAction, idleFormState);

  return (
    <form action={action} noValidate>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="publicId" value={publicId} />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <Field label="Endpoint name" name="name" defaultValue={name} required />
        </div>
        <SubmitButton pendingLabel="Saving…" variant="quiet">
          Save
        </SubmitButton>
      </div>

      <FormMessage state={state} />
    </form>
  );
}

/**
 * Archive, or put back.
 *
 * The button says Archive rather than Delete because nothing is deleted, and the
 * sentence beside it says what archiving actually stops. A destructive-looking
 * button over a non-destructive act trains people to distrust the labels.
 */
export function ThankYouUrlForm({
  slug,
  publicId,
  thankYouUrl,
}: {
  slug: string;
  publicId: string;
  thankYouUrl: string | null;
}) {
  const [state, action] = useActionState(setThankYouUrlAction, idleFormState);
  // Controlled, because React resets an uncontrolled form after its action
  // runs: a refused address would vanish from the field while the sentence
  // under it still talks about it.
  const [value, setValue] = useState(thankYouUrl ?? "");

  // `noValidate` and a text input rather than `type="url"`, so every address
  // reaches the server's check and its sentence. The browser's own URL check
  // accepts `javascript:` and would explain nothing when it refused.
  return (
    <form
      action={(formData) => {
        if (formData.get("intent") === "clear") setValue("");
        action(formData);
      }}
      noValidate
    >
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="publicId" value={publicId} />

      <div className="flex flex-col gap-3 sm:flex-row sm:items-start">
        <div className="flex-1">
          <Field
            label="Thank-you page address"
            name="thankYouUrl"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            placeholder="https://www.yoursite.com/thank-you"
            value={value}
            onChange={(event) => setValue(event.target.value)}
            invalid={state.status === "error"}
            hint="The full address, starting with https://. Leave it empty to use our default page."
          />
        </div>
        {/* Same offset as CreateEndpointForm: puts the button on the input's row. */}
        <div className="flex gap-3 sm:mt-[31px]">
          <SubmitButton pendingLabel="Saving…" variant="quiet">
            Save
          </SubmitButton>
          {thankYouUrl ? (
            <SubmitButton pendingLabel="Saving…" variant="quiet" name="intent" value="clear">
              Use the default page
            </SubmitButton>
          ) : null}
        </div>
      </div>

      <FormMessage state={state} />
    </form>
  );
}

export function ArchiveEndpointForm({
  slug,
  publicId,
  archived,
}: {
  slug: string;
  publicId: string;
  archived: boolean;
}) {
  const [state, action] = useActionState(setEndpointArchivedAction, idleFormState);

  return (
    <form action={action}>
      <input type="hidden" name="slug" value={slug} />
      <input type="hidden" name="publicId" value={publicId} />
      <input type="hidden" name="archived" value={archived ? "false" : "true"} />

      <SubmitButton
        pendingLabel={archived ? "Restoring…" : "Archiving…"}
        variant={archived ? "quiet" : "destructive"}
      >
        {archived ? "Restore endpoint" : "Archive endpoint"}
      </SubmitButton>

      <FormMessage state={state} />
    </form>
  );
}
