import { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  FileText,
  Save,
  Sparkles,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  Badge,
  Button,
  EmptyState,
  Input,
  Modal,
  Select,
  Textarea,
} from '@/components/common';
import { useAuth } from '@/hooks/useAuth';
import { useToast } from '@/hooks/useToast';
import {
  deleteTopicMaterial,
  fetchTopicMaterials,
  generateAndSaveTopicMaterial,
  updateTopicMaterial,
} from '@/services/ai/studyMaterialsService';
import {
  MATERIAL_TYPE_LABELS,
  MATERIAL_TYPE_OPTIONS,
} from '@/utils/academic/studyMaterialBuilder';

export function TopicMaterialsModal({
  isOpen,
  onClose,
  subjectId,
  subjectName = '',
  topic = null,
}) {
  const { user } = useAuth();
  const toast = useToast();

  const [materials, setMaterials] = useState([]);
  const [storageMode, setStorageMode] = useState('supabase');
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');

  const [materialType, setMaterialType] = useState('short_notes');
  const [sourceFile, setSourceFile] = useState(null);
  const [sourceText, setSourceText] = useState('');
  const [generating, setGenerating] = useState(false);

  const [editingId, setEditingId] = useState(null);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const loadMaterials = useCallback(async () => {
    if (!user?.id || !topic?.id) return;
    setLoading(true);
    setLoadError('');
    try {
      const res = await fetchTopicMaterials(user.id, topic.id);
      setMaterials(res.items || []);
      setStorageMode(res.storageMode || 'supabase');
    } catch (err) {
      setLoadError(err?.message || 'Could not load saved notes.');
    } finally {
      setLoading(false);
    }
  }, [user?.id, topic?.id]);

  useEffect(() => {
    if (!isOpen || !topic?.id) return;
    setMaterialType('short_notes');
    setSourceFile(null);
    setSourceText('');
    setEditingId(null);
    loadMaterials();
  }, [isOpen, topic?.id, loadMaterials]);

  const handleGenerate = async () => {
    setGenerating(true);
    try {
      const saved = await generateAndSaveTopicMaterial({
        userId: user?.id,
        subjectId,
        subjectName,
        topic,
        materialType,
        sourceFile,
        sourceText,
      });
      toast.success(
        'Study material ready',
        `${MATERIAL_TYPE_LABELS[materialType] || 'Notes'} created (${
          saved.provenance === 'source_based'
            ? 'grounded in uploaded material'
            : 'AI study aid'
        }).`
      );
      setMaterials((prev) => [saved, ...prev]);
    } catch (err) {
      toast.error('Generation failed', err?.message || 'Please try again.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveEdit = async () => {
    if (!editingId) return;
    setSavingEdit(true);
    try {
      const updated = await updateTopicMaterial(user?.id, editingId, {
        title: editTitle,
        content: editContent,
        topicId: topic?.id,
      });
      setMaterials((prev) =>
        prev.map((m) => (m.id === updated.id ? updated : m))
      );
      setEditingId(null);
      toast.success('Notes saved', updated.title);
    } catch (err) {
      toast.error('Save failed', err?.message || 'Could not save notes.');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await deleteTopicMaterial(user?.id, id, topic?.id);
      setMaterials((prev) => prev.filter((m) => m.id !== id));
      toast.info('Material deleted', 'Removed from topic library.');
    } catch (err) {
      toast.error('Delete failed', err?.message || 'Could not delete.');
    }
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size="xl"
      title={topic ? `Notes & Study Materials — ${topic.title}` : 'Topic Study Materials'}
      description="Upload notes/slides as primary source material or generate notes, exam answers, formulas, summaries, and flashcards."
      footer={
        <Button variant="outline" onClick={onClose}>
          Close
        </Button>
      }
    >
      <div className="space-y-5">
        {loadError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-xl border border-warning-border bg-warning-soft/50 p-3 text-xs text-primary"
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-warning" />
            <span>{loadError}</span>
          </div>
        )}

        {storageMode === 'local_fallback' && (
          <div className="flex items-start gap-2 rounded-xl border border-accent-border bg-accent-soft/35 p-2.5 text-[11px] text-primary">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-accent" />
            <span>
              Saving notes in this browser. Run <code>ALL_IN_ONE_SETUP.sql</code> in Supabase SQL Editor to sync notes across devices.
            </span>
          </div>
        )}

        {/* Generator Controls */}
        <div className="space-y-3 rounded-xl border border-border bg-bg/60 p-3.5">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <Select
              label="Material Format"
              options={MATERIAL_TYPE_OPTIONS}
              value={materialType}
              onChange={(e) => setMaterialType(e.target.value)}
            />
            <div className="flex flex-col justify-end">
              <label className="inline-flex h-10 cursor-pointer items-center justify-center gap-2 rounded-lg border border-border bg-surface px-3 text-xs font-medium text-primary hover:bg-bg-subtle">
                <Upload className="h-3.5 w-3.5 text-accent" />
                <span className="truncate">
                  {sourceFile ? sourceFile.name : 'Upload Lecture Notes / PDF (Optional)'}
                </span>
                <input
                  type="file"
                  accept=".pdf,.docx,.pptx,.txt,.md,.png,.jpg,.jpeg"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) setSourceFile(f);
                    e.target.value = '';
                  }}
                  className="sr-only"
                />
              </label>
            </div>
          </div>

          <Textarea
            label="Or Paste Reference Notes / Textbook Passage (Primary Source)"
            rows={3}
            placeholder="Paste lecture excerpts or textbook paragraphs to ground generated notes, summaries, formulas, and flashcards directly in your material..."
            value={sourceText}
            onChange={(e) => setSourceText(e.target.value)}
          />

          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-[11px] text-text-secondary">
              {sourceFile || sourceText.trim()
                ? 'Source mode: Your uploaded material will be used as the primary reference.'
                : 'AI Study Aid mode: Content synthesized from syllabus topic metadata.'}
            </p>
            <Button
              variant="accent"
              size="sm"
              leftIcon={Sparkles}
              isLoading={generating}
              onClick={handleGenerate}
            >
              Generate {MATERIAL_TYPE_LABELS[materialType]}
            </Button>
          </div>
        </div>

        {/* Saved Study Materials List */}
        {loading ? (
          <p className="py-6 text-center text-xs text-text-muted">
            Loading study materials...
          </p>
        ) : materials.length === 0 ? (
          <EmptyState
            icon={BookOpen}
            title="No study materials saved for this topic yet"
            description="Generate short notes, detailed explanations, formula sheets, exam answer outlines, or flashcards above."
          />
        ) : (
          <div className="max-h-96 space-y-3 overflow-y-auto pr-1">
            {materials.map((item) => {
              const isEditingThis = editingId === item.id;
              return (
                <div
                  key={item.id}
                  className="space-y-2.5 rounded-xl border border-border bg-surface p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge variant="accent" size="sm">
                        {MATERIAL_TYPE_LABELS[item.material_type] || item.material_type}
                      </Badge>
                      <Badge
                        variant={
                          item.provenance === 'source_based' ? 'success' : 'warning'
                        }
                        size="sm"
                      >
                        {item.provenance === 'source_based'
                          ? 'Grounded in Uploaded Material'
                          : 'AI Generated Study Aid'}
                      </Badge>
                    </div>
                    <div className="flex items-center gap-1.5">
                      {!isEditingThis && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => {
                            setEditingId(item.id);
                            setEditTitle(item.title);
                            setEditContent(item.content);
                          }}
                        >
                          Edit
                        </Button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleDelete(item.id)}
                        aria-label="Delete study material"
                        className="rounded p-1.5 text-text-muted hover:bg-danger-soft hover:text-danger"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {isEditingThis ? (
                    <div className="space-y-2">
                      <Input
                        value={editTitle}
                        onChange={(e) => setEditTitle(e.target.value)}
                      />
                      <Textarea
                        rows={5}
                        value={editContent}
                        onChange={(e) => setEditContent(e.target.value)}
                      />
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setEditingId(null)}
                        >
                          Cancel
                        </Button>
                        <Button
                          variant="accent"
                          size="sm"
                          leftIcon={Save}
                          isLoading={savingEdit}
                          onClick={handleSaveEdit}
                        >
                          Save Edits
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-primary sm:text-sm">
                        <FileText className="h-3.5 w-3.5 text-accent" />
                        {item.title}
                      </p>
                      <div className="whitespace-pre-wrap rounded-lg border border-border/70 bg-bg/50 p-3 text-xs leading-relaxed text-primary">
                        {item.content}
                      </div>
                    </>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </Modal>
  );
}
