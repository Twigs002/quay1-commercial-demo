import { Suspense } from "react";
import BrandVideoTool from "@/components/video/BrandVideoTool";

/**
 * Brand a walkthrough video. The tool reads the output name from the query
 * string, so it must sit inside a Suspense boundary (useSearchParams).
 */
export default function BrandVideoPage() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-6">
      <header className="mb-6">
        <h1 className="h-title text-2xl">Brand a walkthrough video</h1>
        <p className="mt-1 text-sm text-muted">
          Add the Quay 1 Commercial intro, outro and logo to a listing video, right here
          in your browser. Nothing is uploaded.
        </p>
      </header>
      <Suspense
        fallback={<p className="text-sm text-muted">Loading the brander...</p>}
      >
        <BrandVideoTool />
      </Suspense>
    </div>
  );
}
