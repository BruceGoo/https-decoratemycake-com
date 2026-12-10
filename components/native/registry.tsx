import type { ComponentType } from "react";

import type { Route, SiteConfig } from "../../lib/site-config";

import type { PageContent } from "../../lib/content";

import HomePage from "./HomePage.tsx";
import ContactPage from "./ContactPage.tsx";
import PricingPage from "./PricingPage.tsx";
import PrivacyPage from "./PrivacyPage.tsx";
import RefundPolicyPage from "./RefundPolicyPage.tsx";
import TermsPage from "./TermsPage.tsx";
import CakeWithNamePage from "./CakeWithNamePage.tsx";

// AUTO-COMPOSED by the per-route native authoring pass — entries are
// merged per route from each accepted patch; hand edits are overwritten.
// An unregistered route renders the deterministic composition.

export type NativeRouteProps = {
  route: Route;
  content: PageContent;
  config: SiteConfig;
};

export const nativeRoutes: Record<string, ComponentType<NativeRouteProps>> = {
  "/": HomePage,
  "/contact/": ContactPage,
  "/pricing/": PricingPage,
  "/privacy/": PrivacyPage,
  "/refund-policy/": RefundPolicyPage,
  "/terms/": TermsPage,
  "/birthday-cake-with-name/": CakeWithNamePage,
};
void HomePage; void ContactPage; void PricingPage; void PrivacyPage; void RefundPolicyPage; void TermsPage; void CakeWithNamePage;

