import { Button } from "../../../../../../src/Button";
import { Page } from "../../../../../../src/Page";

export default function Home() {
  return (
    <Page title="Tổng quan" actions={<Button variant="inverse" icon="plus">Tạo đơn</Button>}>
      <p data-testid="body" className="text-ui text-body">Trang chủ</p>
    </Page>
  );
}
