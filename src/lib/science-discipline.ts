import type { ScienceDiscipline, StoryRecord } from "@/types";

/**
 * Classifies science headlines/abstracts into one of Dear Localhost's 4 core disciplines.
 */
export function inferScienceDiscipline(
  text: string,
  fallback: ScienceDiscipline = "physics"
): ScienceDiscipline {
  const hay = text.toLowerCase();

  if (
    /\b(mathematics|mathematical|theorem|conjecture|algebra|topology|combinatorics|number theory|manifold|euler|riemann|differential equation|prime number|graph theory|polytope)\b/.test(
      hay
    )
  ) {
    return "math";
  }

  if (
    /\b(chemistry|chemical|catalysis|catalyst|catalysts|electrolyte|electrolytes|polymer|polymers|synthesis|crystal structure|ligand|electrochemical|battery|batteries|cathode|anode|lithium|nanomaterial|nanomaterials|organic synthesis|spectroscopy|molecular orbital)\b/.test(
      hay
    )
  ) {
    return "chemistry";
  }

  if (
    /\b(biology|biological|protein|proteins|genome|genomic|genomics|gene|genes|crispr|cell|cells|cellular|neuron|neurons|neuroscience|evolution|microbiome|mrna|ribosome|enzyme|enzymes|cancer|immune|ecology|species|biochemistry|structural biology|alphafold)\b/.test(
      hay
    )
  ) {
    return "biology";
  }

  if (
    /\b(physics|quantum|particle|particles|photon|photons|electron|electrons|superconduct\w*|magnetic|magnetism|plasma|fusion|relativity|cosmology|astrophysics|dark energy|black hole|laser|lasers|optics|condensed matter|gravitation|gravitational|thermodynamic\w*|nuclear|orbit|exoplanet|telescope|spacecraft)\b/.test(
      hay
    )
  ) {
    return "physics";
  }

  return fallback;
}

/**
 * Resolves the stored Science discipline (from `repoStats`) or infers one for older Science rows.
 */
export function resolveStoryScienceDiscipline(
  story: Pick<StoryRecord, "category" | "title" | "summary" | "repoStats">
): ScienceDiscipline | undefined {
  if (story.repoStats?.scienceDiscipline) {
    return story.repoStats.scienceDiscipline;
  }
  if (story.category !== "Science") {
    return undefined;
  }
  return inferScienceDiscipline(`${story.title} ${story.summary}`, "physics");
}
