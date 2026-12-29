import { Diff, parseDiff } from '@nodaic/ui';
import type { ReactElement } from 'react';

const patch = `diff --git a/src/cart.ts b/src/cart.ts
--- a/src/cart.ts
+++ b/src/cart.ts
@@ -8,8 +8,9 @@ export function total(items: Item[])
 export function total(items: Item[]): number {
   let sum = 0;
   for (const item of items) {
-    sum += item.price;
+    sum += item.price * item.count;
   }
-  return sum;
+  // The price is in cents.
+  return Math.round(sum);
 }
 
@@ -40,3 +41,3 @@ export function label(item: Item)
 export function label(item: Item): string {
-  return item.name;
+  return item.title;
 }
`;

const { files } = parseDiff(patch);

export default function Basic(): ReactElement {
  return (
    <>
      {files.map((file) => (
        <Diff key={file.path} {...file} />
      ))}
    </>
  );
}
