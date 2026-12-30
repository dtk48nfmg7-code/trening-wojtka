import { Cinematic } from "@/components/marketing/cinematic";
import { Hero } from "@/components/marketing/hero";
import { DEMOS } from "@/core/demo";

export default function Home() {
  return (
    <>
      <Hero />
      <Cinematic demo={DEMOS[0].report} pricePln={DEMOS[0].pricePln} />
    </>
  );
}
