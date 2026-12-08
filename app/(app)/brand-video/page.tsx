import { Suspense } from "react";
import BrandVideoTool from "@/components/video/BrandVideoTool";

/**
 * Brand a walkthrough video. The tool is a full width landing style page with
 * its own hero, so it renders edge to edge inside the app shell. It reads the
 * output name from the query string, so it sits inside a Suspense boundary
 * (useSearchParams).
 */
export default function BrandVideoPage() {
  return (
    <Suspense fallback={null}>
      <BrandVideoTool />
    </Suspense>
  );
}
