import type { ApiClient } from "../types/api";
import { createMockApi } from "./mock";

// Replace this adapter when the backend implements the agreed contract.
export const api: ApiClient = createMockApi();
