import { useSeoMeta } from '@unhead/react';

const Index = () => {
  useSeoMeta({
    title: 'Remedy',
    description:
      'Find medicine in a crisis. Share what you have, find what you need, and see which pharmacists to trust. Built on Nostr, so no platform can delete it.',
  });

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      <main className="flex-1 flex items-center justify-center px-6">
        <div className="text-center space-y-4 max-w-md">
          <h1 className="text-5xl font-bold">
            Remedy
          </h1>
          <p className="text-xl text-muted-foreground">
            Find medicine in a crisis. Share what you have.
          </p>
          <p className="text-xl text-muted-foreground" lang="ar" dir="rtl">
            اعثر على الدواء في الأزمات. شارك ما لديك.
          </p>
        </div>
      </main>
      <footer className="py-4 text-center text-sm text-muted-foreground space-y-1">
        <p>Not medical advice. Ask a pharmacist.</p>
        <p lang="ar" dir="rtl">
          ليست نصيحة طبية. اسأل الصيدلي.
        </p>
      </footer>
    </div>
  );
};

export default Index;
