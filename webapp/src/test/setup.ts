import "@testing-library/jest-dom/vitest";
import { cleanup } from "@testing-library/react";
import { afterEach, beforeEach } from "vitest";
import { aceptarTerminos } from "../app/preferencias/terminos";

beforeEach(() => {
  aceptarTerminos("uid-admin");
  aceptarTerminos("uid-1");
  aceptarTerminos("uid-cliente");
});

afterEach(() => {
  cleanup();
});
