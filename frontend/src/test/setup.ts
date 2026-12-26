import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";
import { installMatchMedia, resetDevice } from "./device";

installMatchMedia();

afterEach(() => {
  cleanup();
  resetDevice();
});
