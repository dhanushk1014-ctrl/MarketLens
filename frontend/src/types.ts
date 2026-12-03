export interface Competitor {
  id: number;
  name: string;
  website: string | null;
  industry: string;
  location: string | null;
  description: string | null;
  services: string[];
  serviceCategories: string[];
  technologyTrends: string[];
}

export interface ResearchNote {
  id: number;
  title: string;
  findings: string;
  sourceUrl: string | null;
  researchDate: string;
  competitorId: number;
  competitor?: { id: number; name: string } | null;
  serviceCategories: string[];
  technologyTrends: string[];
}

export interface Opportunity {
  id: number;
  title: string;
  marketGap: string;
  description: string;
  potentialService: string;
  industry: string;
  priority: string;
  status: string;
  competitorId: number | null;
  competitor?: { id: number; name: string } | null;
  createdAt: string;
}

export type AIOpportunitySuggestion = Pick<
  Opportunity,
  "title" | "marketGap" | "description" | "potentialService" | "industry" | "priority"
>;
