import { useSeoMeta } from "@unhead/react";
import { useLocation } from "react-router-dom";
import { useEffect } from "react";

import { BasketIllustration } from "@/components/remedy/brand/BasketIllustration";

const NotFound = () => {
  const location = useLocation();

  useSeoMeta({
    title: "404 - Page Not Found",
    description: "The page you are looking for could not be found. Return to the home page to continue browsing.",
  });

  useEffect(() => {
    console.error(
      "404 Error: User attempted to access non-existent route:",
      location.pathname
    );
  }, [location.pathname]);

  return (
    <div className="min-h-screen flex items-center justify-center bg-background px-4">
      <div className="flex max-w-sm flex-col items-center gap-4 text-center">
        <BasketIllustration />
        <h1 className="text-4xl font-bold tracking-[-0.02em]">404</h1>
        <p className="text-xl text-muted-foreground">Oops! Page not found</p>
        <a href="/" className="font-semibold text-band-ink underline underline-offset-4 hover:no-underline">
          Return to Home
        </a>
      </div>
    </div>
  );
};

export default NotFound;
