"use client";

import { ButtonLink } from "@/components/Button";
import { Row } from "@/components/Card";
import { ProductPicture } from "@/components/ProductPicture";
import { QueryState } from "@/components/QueryState";
import { RichText } from "@/components/RichText";
import { Screen } from "@/components/Screen";
import type { Sale } from "@/lib/api/types";
import { t } from "@/lib/i18n";
import { formatKg, formatRiel, formatTime } from "@agri/shared";
import { useChannelPosts } from "./hooks";
import { ScrollToEnd } from "./ScrollToEnd";

export function ChannelScreen() {
  const posts = useChannelPosts();
  return (
    <Screen title={t("app.name")} subtitle={t("channel.subtitle")} variant="chat" back="/">
      <QueryState query={posts} skeleton={["h-66", "h-85"]}>
        {(data) => (
          <div className="flex flex-col gap-2.5">
            {data.map((sale) => <Post key={sale.number} sale={sale} />)}
            <ButtonLink href="/sales" variant="secondary">{t("channel.seeAll")}</ButtonLink>
            <ScrollToEnd count={data.length} />
          </div>
        )}
      </QueryState>
    </Screen>
  );
}

function Post({ sale }: { sale: Sale }) {
  return (
    <article aria-labelledby={`post-${sale.number}`} className="rounded-2xl bg-white p-3.5">
      <div className="flex items-center justify-between gap-2">
        <h2 id={`post-${sale.number}`} className="text-lg leading-6 font-bold">{sale.name}</h2>
        <span className="flex gap-[5px]">
          {sale.products.slice(0, 3).map((product) => (
            <ProductPicture key={product.id} image={product.image} size="small" />
          ))}
        </span>
      </div>
      <p className="mt-1.5 text-[15px] text-muted">{t("sale.fromProvince", { province: sale.province })}</p>
      <div className="mt-1 flex flex-col text-[15px] leading-[25px]">
        {sale.products.map((product) => (
          <Row
            key={product.id}
            label={t("basket.line", { product: product.name, kg: t("common.pricePerKg", { price: formatRiel(product.pricePerKg) }) })}
            value={formatKg(product.offeredKg)}
          />
        ))}
      </div>
      <p className="mt-1.5 text-[15px] leading-5">
        <RichText text={sale.isOpen ? t("channel.orderBefore", { time: formatTime(sale.closesAt) }) : t("channel.closed")} />
      </p>
      <p className="mt-1 mb-1.5 text-right text-[13px] text-muted">{formatTime(sale.openedAt)}</p>
      <ButtonLink
        href={`/?startapp=${sale.number}`}
        variant={sale.isOpen ? "primary" : "secondary"}
        aria-describedby={`post-${sale.number}`}
      >
        {sale.isOpen ? t("channel.order") : t("channel.viewClosed")}
      </ButtonLink>
    </article>
  );
}
