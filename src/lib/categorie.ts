/**
 * Leesbare naam van een notitiecategorie. In Sanity staat de categorie als sleutel
 * (bijvoorbeeld 'vastgoed-ondernemers'); op de site hoort de naam te staan.
 */
const labels: Record<string, string> = {
  'ondernemingsrecht': 'Ondernemingsrecht',
  'vastgoedrecht': 'Vastgoedrecht',
  'vastgoed-ondernemers': 'Vastgoed × Ondernemers',
  'insolventie': 'Insolventie',
  'procesrecht': 'Procesrecht',
  'algemeen': 'Algemeen',
}

export const categoryLabel = (cat: string): string => labels[cat] || cat
