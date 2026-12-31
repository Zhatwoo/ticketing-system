"use client";

import { useState, type FormEvent } from "react";
import { toast } from "@/components/toast";
import { ConfirmDialog, Field, FormError, Icon, SubmitButton } from "@/components/ui";
import { api, type Article, type ArticleCategory } from "@/lib/api";
import { useAction } from "@/lib/hooks";
import { useWorkspace } from "@/lib/workspace";

export function Categories({ categories, articles }: { categories: ArticleCategory[]; articles: Article[] }) {
  const { slug } = useWorkspace();
  const [name, setName] = useState("");
  const add = useAction(() => api.articleCategories.create(slug, { name: name.trim() }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (await add.run()) {
      setName("");
      toast("Category added");
    }
  }
  return (
    <div className="grid gap-5">
      {categories.length ? (
        <ul className="grid gap-3">
          {categories.map((c) => (
            <CategoryRow key={c.id} category={c} count={articles.filter((a) => a.categoryId === c.id).length} />
          ))}
        </ul>
      ) : (
        <p className="text-muted">No categories yet. They group articles in the portal.</p>
      )}
      <form onSubmit={submit} className="grid gap-3 border-t border-line pt-5">
        <Field label="New category">{(p) => <input {...p} required pattern=".*\S.*" title="Type a name" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} className="input" />}</Field>
        <FormError error={add.error} />
        <SubmitButton pending={add.pending} className="btn btn-primary justify-self-start">
          Add category
        </SubmitButton>
      </form>
    </div>
  );
}

function CategoryRow({ category, count }: { category: ArticleCategory; count: number }) {
  const { slug } = useWorkspace();
  const [name, setName] = useState(category.name);
  const [deleting, setDeleting] = useState(false);
  const rename = useAction(() => api.articleCategories.update(slug, category.id, { name: name.trim() }));

  async function submit(e: FormEvent) {
    e.preventDefault();
    if (await rename.run()) toast("Category renamed");
  }
  return (
    <li>
      <form onSubmit={submit} className="flex flex-wrap items-center gap-2">
        <input aria-label={`Name of ${category.name}`} required pattern=".*\S.*" title="Type a name" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} className="input min-w-0 flex-1" />
        {name.trim() !== category.name && (
          <SubmitButton pending={rename.pending} className="btn btn-quiet px-4">
            Rename
          </SubmitButton>
        )}
        <button type="button" onClick={() => setDeleting(true)} aria-label={`Delete ${category.name}`} className="icon-btn text-danger">
          <Icon name="trash" />
        </button>
      </form>
      <p className="mt-1 text-sm text-muted">
        {count} {count === 1 ? "article" : "articles"}
      </p>
      <FormError error={rename.error} />
      <ConfirmDialog
        open={deleting}
        onClose={() => setDeleting(false)}
        title="Delete this category?"
        confirm="Delete category"
        danger
        action={async () => {
          await api.articleCategories.remove(slug, category.id);
          toast("Category deleted");
        }}
      >
        <p className="break-words">
          “{category.name}” is removed. {count > 0 && `Its ${count === 1 ? "article stays" : `${count} articles stay`}, without a category.`}
        </p>
      </ConfirmDialog>
    </li>
  );
}
