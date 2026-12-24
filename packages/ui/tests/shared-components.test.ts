import * as React from "react";
import { renderToString } from "react-dom/server";
import { describe, expect, it } from "vitest";
import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "../src/components/alert.js";
import { Label } from "../src/components/label.js";
import { Skeleton } from "../src/components/skeleton.js";
import { Spinner } from "../src/components/spinner.js";
import { Textarea } from "../src/components/textarea.js";
import { AccessDenied } from "../src/shared/access-denied.js";
import { PageLoader } from "../src/shared/page-loader.js";

describe("@veap/ui additional components", () => {
  it("renders Alert with title, description, and destructive variant", () => {
    const html = renderToString(
      React.createElement(
        Alert,
        { variant: "destructive" },
        React.createElement(AlertTitle, null, "Error"),
        React.createElement(AlertDescription, null, "Something went wrong"),
      ),
    );
    expect(html).toContain('role="alert"');
    expect(html).toContain("Error");
    expect(html).toContain("Something went wrong");
  });

  it("renders Label and Textarea with expected attributes", () => {
    const html = renderToString(
      React.createElement(
        "div",
        null,
        React.createElement(Label, { htmlFor: "bio" }, "Bio"),
        React.createElement(Textarea, {
          id: "bio",
          placeholder: "Tell us about yourself",
        }),
      ),
    );
    expect(html).toContain('for="bio"');
    expect(html).toContain("Bio");
    expect(html).toContain('placeholder="Tell us about yourself"');
  });

  it("renders Skeleton and Spinner", () => {
    const skeletonHtml = renderToString(
      React.createElement(Skeleton, { className: "h-4 w-24" }),
    );
    expect(skeletonHtml).toContain('data-slot="skeleton"');
    expect(skeletonHtml).toContain("h-4 w-24");

    const spinnerHtml = renderToString(React.createElement(Spinner));
    expect(spinnerHtml).toContain("svg");
  });

  it("renders PageLoader and AccessDenied shared views", () => {
    const loaderHtml = renderToString(
      React.createElement(PageLoader, { text: "Loading workspace..." }),
    );
    expect(loaderHtml).toContain("Loading workspace...");

    const deniedHtml = renderToString(React.createElement(AccessDenied));
    expect(deniedHtml).toContain("Access Denied");
    expect(deniedHtml).toContain("Go back home");
  });
});
