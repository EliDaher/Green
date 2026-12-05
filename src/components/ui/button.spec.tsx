import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Button } from "./button";

describe("Button", () => {
  it("renders a single styled link with asChild", () => {
    const html = renderToStaticMarkup(
      <Button asChild><a href="#/quotes/new">إنشاء عرض سعر</a></Button>,
    );

    expect(html).toMatch(/^<a\b[^>]*href="#\/quotes\/new"[^>]*>إنشاء عرض سعر<\/a>$/);
    expect(html).toContain("inline-flex");
  });

  it("disables a native button and shows a spinner while loading", () => {
    const html = renderToStaticMarkup(<Button loading>حفظ العرض</Button>);

    expect(html).toContain('disabled=""');
    expect(html).toContain('aria-busy="true"');
    expect(html).toContain("animate-spin");
    expect(html).toContain("حفظ العرض");
  });
});
