import { Card, ItemRow } from "../src";
import { Example } from "./Example";
import { KHMER, LONG_ENGLISH, LONG_KHMER, PHOTO } from "./samples";

export function ItemRowGallery() {
  return (
    <>
      <Example name="small">
        <Card><ItemRow photoUrl={PHOTO} name={KHMER} detail="3,000 ៛/គីឡូ" end="22 គីឡូ" /></Card>
      </Example>
      <Example name="small, two details, nothing at the end">
        <Card><ItemRow photoUrl={PHOTO} name={KHMER} detail="3,000 ៛/គីឡូ" detail2="ធម្មតា 40 គីឡូ" /></Card>
      </Example>
      <Example name="large, two details">
        <Card><ItemRow size="large" photoUrl={PHOTO} name={KHMER} detail="3,000 ៛/គីឡូ" detail2="នៅសល់ 22 គីឡូ" end="6,000 ៛" /></Card>
      </Example>
      <Example name="no photo, name only">
        <Card><ItemRow photoUrl={null} name={KHMER} /></Card>
        <Card><ItemRow size="large" photoUrl={null} name={KHMER} /></Card>
      </Example>
      <Example name="a photo that cannot load"><Card><ItemRow photoUrl="data:image/png;base64,broken" name={KHMER} detail="3,000 ៛/គីឡូ" /></Card></Example>
      <Example name="long text">
        <Card><ItemRow photoUrl={PHOTO} name={LONG_KHMER} detail={LONG_ENGLISH} detail2={LONG_KHMER} end="1,234,500 ៛" /></Card>
        <Card><ItemRow size="large" photoUrl={PHOTO} name={LONG_ENGLISH} end={LONG_KHMER} /></Card>
        <Card><ItemRow photoUrl={null} name={"Kampong".repeat(8)} end="6,000 ៛" /></Card>
      </Example>
    </>
  );
}
