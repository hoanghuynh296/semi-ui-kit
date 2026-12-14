import { Button } from "../../../../../../../src/Button";
import { MinimalHeader } from "../../../../../../../src/MinimalHeader";
import { PageActions } from "../../../../../../../src/PageActions";
import { PageTitle } from "../../../../../../../src/PageTitle";

// What a page writes above its title: on a phone it all goes under it.
export default function Above() {
  return (
    <>
      <MinimalHeader primary={<Button variant="secondary">Xuất file</Button>} />
      <PageTitle title="Đối soát" />
      <PageActions>
        <Button variant="secondary">Nhập file</Button>
      </PageActions>
    </>
  );
}
