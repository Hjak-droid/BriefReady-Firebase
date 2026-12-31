import { sample } from "./brief";

export const templates = [
  {
    id: "bakery",
    name: "Bakery website",
    description: "Menu, pickup orders and a tight deadline",
    request: sample.originalRequest,
  },
  {
    id: "shop",
    name: "Online store",
    description: "Shopping cart, payments and a budget",
    request:
      "We need a modern online store with a shopping cart and online payments. We will supply the product photos. Our budget is ₹50,000. Please launch ASAP.",
  },
  {
    id: "fitness",
    name: "Fitness app",
    description: "Member login, class booking and launch",
    request:
      "Build a simple mobile app for our gym with login and class booking. We will provide the logo. We need the first version by 15 March 2027.",
  },
];

export function getTemplate(id: string | null) {
  return templates.find((item) => item.id === id)?.request ?? "";
}
