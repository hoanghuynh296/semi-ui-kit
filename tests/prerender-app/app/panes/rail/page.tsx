import { Button, Page, SubNav } from "@semi/ui";

// The SubNav rail (round 114b, B5): an item with an icon and a count, one with an icon and a text, one with no icon
// (initials), a header and group labels (hidden in the rail). A server page: the choice is read before paint.
export default function PanesRailPage() {
  return (
    <main className="min-h-dvh flex flex-col bg-canvas">
      <Page
        layout="two-column"
        title="Cài đặt"
        subNav={
          <SubNav
            label="Mục"
            activeId="a"
            header={<Button variant="inverse" icon="plus" className="w-full">Mới</Button>}
            sections={[
              {
                label: "Chung",
                items: [
                  { id: "a", label: "Tài khoản", icon: "user", meta: 12, href: "/panes/rail" },
                  { id: "b", label: "Thông báo", icon: "bell", meta: "mới", href: "/panes/rail/b" },
                  { id: "c", label: "Chat model picker", href: "/panes/rail/c" },
                ],
              },
            ]}
          />
        }
      >
        <p className="text-ui text-body">Nội dung</p>
      </Page>
    </main>
  );
}
