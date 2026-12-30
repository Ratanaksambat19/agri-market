"use client";

import Link from "next/link";
import { useLayoutEffect, useRef, useState } from "react";
import type { Item } from "@agri/api";
import { formatKg, formatRiel } from "@agri/shared";
import {
  BackIcon, BoxIcon, Button, Card, Chip, ItemRow, matches, Message, PlusIcon, PullToRefresh, QueryState, ScreenLayout, SearchField, SearchIcon,
} from "@agri/ui";
import { ActionLink, Can } from "@/access";
import { t } from "@/lib/i18n";
import { itemName } from "@/lib/itemName";
import { useItems } from "@/queries/items";
import { StaffTabs } from "@/shell/StaffTabs";

export function ItemsScreen() {
  const items = useItems({ includeHidden: true });
  return (
    <ScreenLayout title={t("itemList.title")} subtitle={t("itemList.subtitle")} tabs={<StaffTabs current="items" />}>
      <PullToRefresh onRefresh={() => items.refetch()}>
        <QueryState query={items} skeleton={["h-12", "h-[500px]"]}>
          {(all) => (all.length > 0 ? <ItemList items={all} /> : <NoItems />)}
        </QueryState>
      </PullToRefresh>
    </ScreenLayout>
  );
}

function NoItems() {
  return (
    <Message icon={<BoxIcon className="size-12" />} title={t("itemList.empty")}>
      <ActionLink action="items.create" href="/items/new">{t("itemList.add")}</ActionLink>
    </Message>
  );
}

function ItemList({ items }: { items: Item[] }) {
  // Next.js keeps this screen while an item is open, so the text is still there afterwards.
  const [search, setSearch] = useState("");
  const ref = useRef<HTMLDivElement>(null);
  // Runs each time the screen comes back. React may have moved it in the page by then, which scrolls it to the top.
  // ScreenLayout wrote down the last place.
  useLayoutEffect(() => {
    const area = ref.current?.closest("main");
    if (area) area.scrollTop = Number(area.dataset.scroll ?? 0);
  }, []);
  const found = items.filter(({ nameKm, nameEn, code }) => matches(`${nameKm} ${nameEn ?? ""} ${code}`, search));
  return (
    <div ref={ref} className="flex flex-col gap-3">
      <div className="flex gap-2.5">
        <div className="min-w-0 flex-1">
          <SearchField label={t("itemList.search")} value={search} onChange={setSearch} />
        </div>
        <Can action="items.create">
          <div className="w-12 shrink-0">
            <ActionLink action="items.create" href="/items/new" aria-label={t("itemList.add")}><PlusIcon /></ActionLink>
          </div>
        </Can>
      </div>
      {found.length > 0 ? (
        <Card className="overflow-hidden">
          <ul>
            {found.map((item) => (
              <li key={item.id} className="group">
                <Can action="items.edit" fallback={<div className="px-3.5"><Row item={item} /></div>}>
                  <Link href={`/items/${item.id}`} className="block px-3.5 -outline-offset-3 active:bg-primary-tint"><Row item={item} opens /></Link>
                </Can>
              </li>
            ))}
          </ul>
        </Card>
      ) : (
        <Message icon={<SearchIcon className="size-12" />} title={t("itemList.noMatch")}>
          <Button variant="secondary" onClick={() => setSearch("")}>{t("common.clearSearch")}</Button>
        </Message>
      )}
    </div>
  );
}

function Row({ item, opens = false }: { item: Item; opens?: boolean }) {
  return (
    <div className="border-b border-line py-2.5 group-last:border-transparent">
      <ItemRow
        size="large"
        photoUrl={item.photoUrl}
        name={itemName(item)}
        detail={t("common.pricePerKg", { price: formatRiel(item.pricePerKg) })}
        detail2={t("itemList.usual", { amount: formatKg(item.usualKg) })}
        end={
          (item.hidden || opens) && (
            <span className="flex items-center gap-2">
              {item.hidden && <Chip tone="neutral">{t("itemList.hidden")}</Chip>}
              {opens && <BackIcon className="size-5 rotate-180 text-muted" />}
            </span>
          )
        }
      />
    </div>
  );
}
