import type { MessageKey } from "../lib/i18n";

export interface PolicySection {
  title: string;
  paragraphs: string[];
}

export function buildServicePolicySections(t: (key: MessageKey) => string, shipNote: string): PolicySection[] {
  return [
    {
      title: t("servicePolicy.copy.shipping"),
      paragraphs: [
        shipNote,
        t("servicePolicy.copy.checkoutCurrentlyShowsFreeShipping"),
        t("servicePolicy.copy.deliveryTimeVariesByDestination"),
      ],
    },
    {
      title: t("servicePolicy.copy.returnsAfterSales"),
      paragraphs: [
        t("servicePolicy.copy.toCancelOrRequestA"),
        t("servicePolicy.copy.ifAnItemArrivesDamaged"),
        t("servicePolicy.copy.onlinePaymentsAndAutomaticRefunds"),
      ],
    },
    {
      title: t("servicePolicy.copy.contactVelnora"),
      paragraphs: [
        t("servicePolicy.copy.onlineSupportHours0900"),
      ],
    },
  ];
}
