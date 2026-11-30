"use client";

/**
 * How the category page below the showroom strip gets its product list. FootwearShowroom
 * provides Megg's own catalogue listing (BrowseRoute) here, so the showroom components never
 * talk to the products API themselves.
 */
import { createContext, useContext, type ReactNode } from "react";
import type { Category } from "@/lib/showroom/catalog";

export interface ShowroomListing {
  /** Product listing for one shelf (its subcategories). */
  render: (shelf: Category) => ReactNode;
}

export const ShowroomListingContext = createContext<ShowroomListing>({ render: () => null });

export const useShowroomListing = () => useContext(ShowroomListingContext);
