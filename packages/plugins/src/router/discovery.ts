import { app } from "@veap/kernel";
import { cache } from "react";
import {
  isPluginsContextBound,
  pluginsContext,
  ROUTER_SERVICE,
} from "../common/index.js";
import { matchRoute } from "./matcher.js";
import type { RouterService } from "./router.service.js";

export { matchRoute };

async function getRouterService(): Promise<RouterService> {
  if (isPluginsContextBound() && pluginsContext().router) {
    return pluginsContext().router as RouterService;
  }
  return app(ROUTER_SERVICE);
}

export async function getPluginsWithHomepage(): Promise<
  { id: string; name: string }[]
> {
  return (await getRouterService()).getPluginsWithHomepage();
}

export { getPluginsWithHomepage as getModulesWithHomepage };

/**
 * Builds a unified `RouteTree` from all enabled plugins.
 *
 * All trees are merged into a single `RouteTree` instance that can be
 * passed to the `VeapRouter` component.
 *
 * @param includePrivate - If true, includes private routes prefixed with the configured privatePath.
 * @returns A fully merged `RouteTree` instance.
 */
export const buildRouteTree = cache(async (includePrivate: boolean = false) => {
  return (await getRouterService()).buildRouteTree(includePrivate);
});

/**
 * Registers an internal route rewrite rule in RouterService.
 *
 * @param from - Incoming public path (e.g. "/logowanie")
 * @param to - Target virtual path (e.g. "/signin")
 */
export async function addRouteRewrite(from: string, to: string): Promise<void> {
  const router = await getRouterService();
  router.addRewrite(from, to);
}

/**
 * Returns all registered route rewrites.
 */
export async function getRouteRewrites(): Promise<Map<string, string>> {
  const router = await getRouterService();
  return router.getRewrites();
}
