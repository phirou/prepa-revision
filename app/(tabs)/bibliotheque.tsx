import { EmptyState } from '../../src/components/EmptyState';
import { Screen } from '../../src/components/Screen';

/** Bibliothèque: nothing yet. The next brick fills it. */
export default function LibraryScreen() {
  return (
    <Screen title="Bibliothèque" back={false}>
      <EmptyState
        title="Fiches et animations : bientôt ici"
        body="Tu y retrouveras les fiches de cours et des animations pour revoir un chapitre avant une session."
      />
    </Screen>
  );
}
