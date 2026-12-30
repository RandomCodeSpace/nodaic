import { Field, FileUpload, NumberInput, PasswordInput, Stack, Translation, type Words } from '@nodaic/ui';
import type { ReactElement } from 'react';

const german: Partial<Words> = {
  decrease: 'Weniger',
  increase: 'Mehr',
  remove: (name) => `${name} entfernen`,
  removeFilter: (name) => `Filter entfernen: ${name}`,
  selectFile: 'Datei auswählen',
  showPassword: 'Passwort anzeigen',
};

export default function GermanForm(): ReactElement {
  return (
    <Translation words={german}>
      <Stack>
        <Field label="Passwort">
          <PasswordInput autoComplete="off" />
        </Field>
        <Field label="Personen">
          <NumberInput defaultValue={2} min={1} max={8} />
        </Field>
        <Field label="Rechnung" hint="PDF, höchstens 5 MB">
          <FileUpload accept=".pdf" maxSize={5_000_000} />
        </Field>
      </Stack>
    </Translation>
  );
}
