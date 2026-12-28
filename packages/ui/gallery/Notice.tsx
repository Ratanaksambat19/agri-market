import { Notice } from "../src";
import { Example } from "./Example";
import { LONG_ENGLISH, LONG_KHMER } from "./samples";

export function NoticeGallery() {
  return (
    <>
      <Example name="info"><Notice tone="info">{LONG_ENGLISH}</Notice></Example>
      <Example name="info with title"><Notice tone="info" title="ចំណាំ">{LONG_KHMER}</Notice></Example>
      <Example name="warning"><Notice tone="warning">{LONG_ENGLISH}</Notice></Example>
      <Example name="warning with title"><Notice tone="warning" title="ទំនិញខ្លះអស់ហើយ">{LONG_KHMER}</Notice></Example>
    </>
  );
}
