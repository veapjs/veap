import { getCurrentSession } from "@veap/auth";
import { getTranslation } from "@veap/intl/server";
import {
  Badge,
  Button,
  Empty,
  EmptyContent,
  EmptyDescription,
  EmptyHeader,
  EmptyTitle,
  Skeleton,
} from "@veap/ui";
import { Compass, Sparkles } from "lucide-react";
import Link from "next/link";
import { connection } from "next/server";
import { Suspense } from "react";
import { ListingCard } from "@/components/listing-card";
import { SearchFilterBar } from "@/components/search-filter-bar";
import {
  getAmenityTagsCatalog,
  getCategoriesCatalog,
  getPlatformPublicSettings,
  searchPublishedListings,
} from "@/lib/queries";
import { getCachedPlatformStats } from "@/lib/services/activity-log";

type SearchParamsInput = Promise<Record<string, string | string[] | undefined>>;

function pickFirst(v: string | string[] | undefined): string | undefined {
  if (Array.isArray(v)) return v[0];
  return v;
}

function ExploreSkeleton() {
  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      <Skeleton className="mx-auto h-14 max-w-4xl rounded-full" />
      <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {["sk-1", "sk-2", "sk-3", "sk-4", "sk-5", "sk-6", "sk-7", "sk-8"].map(
          (id) => (
            <Skeleton key={id} className="aspect-[4/3.4] rounded-2xl" />
          ),
        )}
      </div>
    </div>
  );
}

async function ExploreContent({
  searchParams,
}: {
  searchParams: SearchParamsInput;
}) {
  await connection();
  const raw = await searchParams;
  const { t, locale } = await getTranslation();
  const { user } = await getCurrentSession();

  const filters = {
    q: pickFirst(raw.q),
    category: pickFirst(raw.category),
    tag: pickFirst(raw.tag),
    guests: pickFirst(raw.guests) ? Number(pickFirst(raw.guests)) : undefined,
    maxPrice: pickFirst(raw.maxPrice)
      ? Number(pickFirst(raw.maxPrice))
      : undefined,
    instant: pickFirst(raw.instant) === "1",
    superhost: pickFirst(raw.superhost) === "1",
  };

  const [{ flat: categories }, tags, listings, settings, stats] =
    await Promise.all([
      getCategoriesCatalog(locale),
      getAmenityTagsCatalog(locale),
      searchPublishedListings(filters, locale, user?.id),
      getPlatformPublicSettings(locale),
      getCachedPlatformStats(),
    ]);

  return (
    <div className="mx-auto max-w-7xl space-y-7 px-4 py-7 sm:px-6 lg:px-8">
      <SearchFilterBar
        categories={categories}
        tags={tags}
        initialFilters={filters}
        currency={settings.currency}
      />

      <div className="flex flex-wrap items-center justify-between gap-3 border-b pb-3">
        <div className="flex items-center gap-2">
          <span className="text-sm font-semibold">
            {t("search.resultsCount", { count: listings.length })}
          </span>
          <Badge variant="outline" className="text-[11px]">
            <Sparkles className="mr-1 size-3 text-primary" />
            Prowizja Veap: {settings.serviceFeePercent}%
          </Badge>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs text-muted-foreground">
          <span>
            Rezerwacje: <strong>{stats.totalBookings}</strong>
          </span>
          <span>·</span>
          <span>
            Opinie: <strong>{stats.totalReviews}</strong>
          </span>
          <span>·</span>
          <Link
            href="/deals"
            className="font-semibold text-primary hover:underline"
          >
            Oferty -10% (/deals) →
          </Link>
        </div>
      </div>

      {listings.length === 0 ? (
        <Empty className="rounded-3xl border py-16">
          <EmptyHeader>
            <EmptyTitle>{t("listing.noListingsTitle")}</EmptyTitle>
            <EmptyDescription>{t("listing.noListingsDesc")}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button asChild variant="outline" className="rounded-full">
              <Link href="/">
                <Compass className="mr-2 size-4" />
                {t("search.clearFilters")}
              </Link>
            </Button>
          </EmptyContent>
        </Empty>
      ) : (
        <div className="grid gap-x-6 gap-y-9 sm:grid-cols-2 lg:grid-cols-4">
          {listings.map((item) => (
            <ListingCard
              key={item.id}
              listing={item}
              currency={settings.currency}
              perNightLabel={t("listing.perNight")}
              guestsLabel={t("listing.guestsCount", {
                count: item.maxGuests,
              })}
              isAuthenticated={Boolean(user)}
            />
          ))}
        </div>
      )}
    </div>
  );
}

export default function HomePage({
  searchParams,
}: {
  searchParams: SearchParamsInput;
}) {
  return (
    <Suspense fallback={<ExploreSkeleton />}>
      <ExploreContent searchParams={searchParams} />
    </Suspense>
  );
}
