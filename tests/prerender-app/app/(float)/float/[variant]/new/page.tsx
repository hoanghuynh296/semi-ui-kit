"use client";

import { Input } from "../../../../../../../src/Field";
import { FormActions } from "../../../../../../../src/FormActions";
import { Page } from "../../../../../../../src/Page";

export default function New() {
  return (
    <Page title="Đơn mới">
      <form onSubmit={(e) => e.preventDefault()} className="flex flex-col gap-4">
        <Input aria-label="Khách" />
        <FormActions create onCancel={() => history.back()} />
      </form>
    </Page>
  );
}
