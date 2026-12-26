import "./style.css";
import { catalogue } from "./catalogue.ts";
import { estTri, formatPrix, trierProduits } from "./outils.ts";
import {
  ajouterAuPanier,
  changerQuantite,
  codeValide,
  CODE_PROMO,
  POURCENTAGE_REMISE,
  quantiteDans,
  resumeCommande,
  retirerDuPanier,
  nombreArticles,
} from "./panier.ts";
import type { LignePanier, Produit, Tri } from "./types.ts";

function trouver<T extends HTMLElement>(selecteur: string): T {
  const element = document.querySelector<T>(selecteur);
  if (!element) {
    throw new Error(`Élément ${selecteur} introuvable : vérifiez index.html`);
  }
  return element;
}

const zoneCatalogue = trouver<HTMLDivElement>("#catalogue");
const listePanier = trouver<HTMLUListElement>("#lignes-panier");
const zoneTotal = trouver<HTMLElement>("#total");
const zoneSousTotal = trouver<HTMLElement>("#sous-total");
const zoneRemise = trouver<HTMLElement>("#remise");
const zoneLivraison = trouver<HTMLElement>("#livraison");
const compteur = trouver<HTMLSpanElement>("#compteur");
const champRecherche = trouver<HTMLInputElement>("#recherche");
const filtreCategorie = trouver<HTMLSelectElement>("#filtre-categorie");
const choixTri = trouver<HTMLSelectElement>("#tri");
const messageVide = trouver<HTMLParagraphElement>("#panier-vide");
const boutonVider = trouver<HTMLButtonElement>("#vider-panier");
const formulairePromo = trouver<HTMLFormElement>("#formulaire-promo");
const champPromo = trouver<HTMLInputElement>("#code-promo");
const messagePromo = trouver<HTMLParagraphElement>("#message-promo");

const CLE_PANIER = "panier";

function chargerPanier(): LignePanier[] {
  try {
    const texte = localStorage.getItem(CLE_PANIER);
    if (!texte) return [];

    const lignes: unknown = JSON.parse(texte);
    if (!Array.isArray(lignes)) return [];

    return lignes.flatMap((element): LignePanier[] => {
      if (typeof element !== "object" || element === null) return [];

      const ligne = element as { produit?: { id?: unknown }; quantite?: unknown };
      const id = ligne.produit?.id;
      if (
        typeof id !== "string" ||
        typeof ligne.quantite !== "number" ||
        !Number.isInteger(ligne.quantite) ||
        ligne.quantite <= 0
      ) {
        return [];
      }

      const produit = catalogue.find((item) => String(item.id) === id);
      if (!produit) return [];
      const quantite = Math.min(ligne.quantite, produit.stock);
      return quantite > 0 ? [{ produit, quantite }] : [];
    });
  } catch {
    return [];
  }
}

let panier: LignePanier[] = chargerPanier();
let tri: Tri = "aucun";
let codePromo = "";

function creerCarte(produit: Produit): HTMLElement {
  const carte = document.createElement("article");
  carte.className = "carte";

  const titre = document.createElement("h3");
  titre.textContent = produit.nom;

  const prix = document.createElement("p");
  prix.className = "prix";
  prix.textContent = formatPrix(produit.prix);

  const ligneStock = document.createElement("p");
  ligneStock.className = "stock";

  const bouton = document.createElement("button");
  bouton.type = "button";
  bouton.textContent = "Ajouter au panier";

  const reste = produit.stock - quantiteDans(panier, produit.id);

  if (produit.stock === 0) {
    ligneStock.textContent = "Rupture de stock";
    bouton.textContent = "Épuisé";
    bouton.disabled = true;
  } else if (reste === 0) {
    ligneStock.textContent = "Tout le stock est dans votre panier";
    bouton.textContent = "Stock atteint";
    bouton.disabled = true;
  } else if (reste <= 3) {
    ligneStock.textContent = `Plus que ${reste} disponible(s)`;
  } else {
    ligneStock.textContent = `En stock : ${reste}`;
  }

  bouton.addEventListener("click", () => {
    panier = ajouterAuPanier(panier, produit);
    afficherPanier();
  });

  carte.append(titre, prix, ligneStock, bouton);
  return carte;
}

function creerBouton(texte: string, action: () => void): HTMLButtonElement {
  const bouton = document.createElement("button");
  bouton.type = "button";
  bouton.textContent = texte;
  bouton.addEventListener("click", action);
  return bouton;
}

function creerLignePanier(ligne: LignePanier): HTMLLIElement {
  const li = document.createElement("li");

  const moins = creerBouton("-", () => {
    panier = changerQuantite(panier, ligne.produit.id, -1);
    afficherPanier();
  });

  const plus = creerBouton("+", () => {
    panier = changerQuantite(panier, ligne.produit.id, 1);
    afficherPanier();
  });
  plus.disabled = ligne.quantite >= ligne.produit.stock;

  const retirer = creerBouton("Retirer", () => {
    panier = retirerDuPanier(panier, ligne.produit.id);
    afficherPanier();
  });

  li.append(
    moins,
    ` ${ligne.quantite} `,
    plus,
    ` ${ligne.produit.nom} : ${formatPrix(ligne.produit.prix * ligne.quantite)} `,
    retirer
  );
  return li;
}

function afficherPanier(): void {
  listePanier.replaceChildren(...panier.map(creerLignePanier));
  compteur.textContent = String(nombreArticles(panier));
  messageVide.hidden = panier.length > 0;
  boutonVider.disabled = panier.length === 0;

  const resume = resumeCommande(panier, codePromo);
  zoneSousTotal.textContent = formatPrix(resume.sousTotal);
  zoneRemise.textContent = formatPrix(resume.remise);
  zoneLivraison.textContent = resume.livraison === 0 ? "Offerte" : formatPrix(resume.livraison);
  zoneTotal.textContent = formatPrix(resume.total);

  try {
    localStorage.setItem(CLE_PANIER, JSON.stringify(panier));
  } catch {
    console.warn("Impossible d'enregistrer le panier.");
  }

  afficherCatalogue();
}

function produitsAffiches(): Produit[] {
  const categorie = filtreCategorie.value;
  const texte = champRecherche.value.trim().toLowerCase();

  const filtres = catalogue.filter((produit) => {
    const bonneCategorie = categorie === "toutes" || produit.categorie === categorie;
    const bonNom = produit.nom.toLowerCase().includes(texte);
    return bonneCategorie && bonNom;
  });

  return trierProduits(filtres, tri);
}

function afficherCatalogue(): void {
  const produits = produitsAffiches();

  if (produits.length === 0) {
    const message = document.createElement("p");
    message.textContent = "Aucun produit ne correspond à votre recherche.";
    zoneCatalogue.replaceChildren(message);
    return;
  }

  zoneCatalogue.replaceChildren(...produits.map(creerCarte));
}

champRecherche.addEventListener("input", afficherCatalogue);
filtreCategorie.addEventListener("change", afficherCatalogue);

choixTri.addEventListener("change", () => {
  if (estTri(choixTri.value)) {
    tri = choixTri.value;
    afficherCatalogue();
  }
});

boutonVider.addEventListener("click", () => {
  if (confirm("Voulez-vous vraiment vider le panier ?")) {
    panier = [];
    afficherPanier();
  }
});

formulairePromo.addEventListener("submit", (evenement) => {
  evenement.preventDefault();
  if (codeValide(champPromo.value)) {
    codePromo = champPromo.value;
    messagePromo.textContent = `Code ${CODE_PROMO} appliqué : ${POURCENTAGE_REMISE} % de remise.`;
  } else {
    codePromo = "";
    messagePromo.textContent = "Code inconnu.";
  }
  afficherPanier();
});

console.log("La boutique démarre");

afficherPanier();