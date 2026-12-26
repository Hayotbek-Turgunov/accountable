import type { ContactDetail, DealDetail, Organization, OrganizationDetail } from "../api/types";
import { authored, contact, deal } from "./factories";

let nextOrganizationId = 3000;

export function organization(extra: Partial<Organization> = {}): Organization {
  const id = extra.id ?? nextOrganizationId++;
  return {
    id,
    name: `Organization ${id}`,
    website: null,
    industry: null,
    notes: null,
    contact_count: 0,
    open_deal_count: 0,
    open_value: 0,
    ...authored(),
    ...extra,
  };
}

export function organizationDetail(extra: Partial<OrganizationDetail> = {}): OrganizationDetail {
  return { ...organization(), contacts: [], deals: [], timeline: [], ...extra };
}

export function contactDetail(extra: Partial<ContactDetail> = {}): ContactDetail {
  return { ...contact(), deals: [], timeline: [], ...extra };
}

export function dealDetail(extra: Partial<DealDetail> = {}): DealDetail {
  return { ...deal("new", 10000, 0), timeline: [], ...extra };
}
