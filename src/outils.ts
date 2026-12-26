import type { LignePanier, Produit, Tri } from "./types.ts";

const formateur = new Intl.NumberFormat("fr-SN", { style: "currency", currency: "XOF" });

export function formatPrix(montant: number): string {
  return formateur.format(montant);
}

export function estTri(valeur: string): valeur is Tri {
  return (
    valeur === "aucun" ||
    valeur === "prix-croissant" ||
    valeur === "prix-decroissant" ||
    valeur === "nom"
  );
}

export function trierProduits(produits: Produit[], tri: Tri): Produit[] {
  switch (tri) {
    case "prix-croissant":
      return produits.toSorted((a, b) => a.prix - b.prix);
    case "prix-decroissant":
      return produits.toSorted((a, b) => b.prix - a.prix);
    case "nom":
      return produits.toSorted((a, b) => a.nom.localeCompare(b.nom, "fr"));
    case "aucun":
      return [...produits];
  }
}

export const CLE_PANIER = "boutique-panier";

export function panierVersTexte(panier: LignePanier[]): string {
  return JSON.stringify(
    panier.map((ligne) => ({ id: ligne.produit.id, quantite: ligne.quantite }))
  );
}

function estLigneEnregistree(element: unknown): element is { id: number; quantite: number } {
  return (
    typeof element === "object" &&
    element !== null &&
    "id" in element &&
    "quantite" in element &&
    typeof element.id === "number" &&
    typeof element.quantite === "number"
  );
}

export function texteVersPanier(texte: string | null, catalogue: Produit[]): LignePanier[] {
  if (texte === null) {
    return [];
  }

  let donnees: unknown;
  try {
    donnees = JSON.parse(texte);
  } catch {
    return [];
  }

  if (!Array.isArray(donnees)) {
    return [];
  }

  const elements: unknown[] = donnees;
  const panier: LignePanier[] = [];

  for (const element of elements) {
    if (!estLigneEnregistree(element)) {
      continue;
    }
    if (!Number.isInteger(element.quantite) || element.quantite <= 0) {
      continue;
    }
    const produit = catalogue.find((p) => p.id === element.id);
    if (produit === undefined || produit.stock === 0) {
      continue;
    }
    if (panier.some((ligne) => ligne.produit.id === produit.id)) {
      continue;
    }
    panier.push({ produit, quantite: Math.min(element.quantite, produit.stock) });
  }

  return panier;
}