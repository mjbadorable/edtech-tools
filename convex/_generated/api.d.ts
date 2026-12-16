/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as qaAuth from "../qaAuth.js";
import type * as qaCategories from "../qaCategories.js";
import type * as qaFieldCaps from "../qaFieldCaps.js";
import type * as qaImportKeys from "../qaImportKeys.js";
import type * as qaSystemName from "../qaSystemName.js";
import type * as qaTracker from "../qaTracker.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  qaAuth: typeof qaAuth;
  qaCategories: typeof qaCategories;
  qaFieldCaps: typeof qaFieldCaps;
  qaImportKeys: typeof qaImportKeys;
  qaSystemName: typeof qaSystemName;
  qaTracker: typeof qaTracker;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
