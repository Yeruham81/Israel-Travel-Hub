import type { IndicativePrice, ISODate } from "@/data/registry";
import airportFares from "../../admin-app/private/src/airport-fares.json";

export interface AirportTransferRate {
  id: string;
  destination: string;
  popular: boolean;
  price: IndicativePrice;
}

/** Moshe Barak's published starting rates, not live availability or a booking quote. */
export const airportTransferRates: AirportTransferRate[] = (
  [
    ["tel-aviv", "Tel Aviv & Jaffa", airportFares["tel-aviv"], true],
    ["jerusalem", "Jerusalem", airportFares["jerusalem"], true],
    ["haifa", "Haifa", airportFares["haifa"], true],
    ["dead-sea", "Ein Bokek · Dead Sea", airportFares["dead-sea"], true],
    ["raanana", "Ra’anana", airportFares["raanana"], false],
    ["herzliya", "Herzliya", airportFares["herzliya"], false],
    ["netanya", "Netanya", airportFares["netanya"], false],
    ["ashdod", "Ashdod", airportFares["ashdod"], false],
    ["caesarea", "Caesarea", airportFares["caesarea"], false],
    ["nazareth", "Nazareth", airportFares["nazareth"], false],
    ["eilat", "Eilat", airportFares["eilat"], false],
  ] as const
).map(([id, destination, amount, popular]) => ({
  id,
  destination,
  popular,
  price: {
    kind: "published_starting_rate",
    currency: "ILS",
    amount,
    basis: "per_vehicle",
    maxPartySize: 4,
    conditions:
      "One-way weekday transfer for up to 4 passengers. Extra charges may apply for night, weekend or holiday trips. I confirm the final price and availability in writing; contact me in advance, preferably early for larger parties or special vehicle needs.",
    sourceId: "moshe-airport-transfers",
  },
}));

export const airportTransferContact = {
  name: "Moshe Barak",
  email: "reservations@israel-taxi.com",
  deliveryMode: "server_email" as const,
};

export const PRIVATE_DRIVER_CHECK_DATE: ISODate = "2026-11-17";
export const privateDriverServices = [
  { id: "intercity", label: "Intercity transfer" },
  { id: "day-hire", label: "Private driver by the day" },
  { id: "multi-stop", label: "Multi-stop journey" },
] as const;
export type PrivateDriverServiceId = (typeof privateDriverServices)[number]["id"];
export const privateDriverContact = {
  name: airportTransferContact.name,
  email: airportTransferContact.email,
  deliveryMode: "server_email" as const,
};
