import type { PathwayDefinition } from "../../src/lib/health-pathways";

export const approvedFixture = {
  id: "synthetic-glucose",
  version: 1,
  title: { en: "Test glucose group", ru: "Тестовая группа глюкозы" },
  description: {
    en: "Synthetic measurements for testing",
    ru: "Синтетические измерения для теста",
  },
  groups: [
    {
      id: "glucose",
      required: true,
      alternatives: [
        { measurementKey: "glucose_serum", specimen: "serum", modifier: null },
        {
          measurementKey: "glucose_plasma",
          specimen: "plasma",
          modifier: null,
        },
      ],
    },
    {
      id: "fasting",
      required: false,
      alternatives: [
        {
          measurementKey: "fasting_glucose",
          specimen: "plasma",
          modifier: "fasting",
        },
      ],
    },
  ],
  systemIds: ["metabolic"],
  articleIds: ["measurement:en:glucose"],
  status: "approved",
  review: {
    reviewerId: "synthetic-reviewer",
    reviewedAt: "2026-09-10T12:00:00Z",
  },
} satisfies PathwayDefinition;
