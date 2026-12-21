import { useState, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useDateFormat } from '@/hooks/use-date-format';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  DataTable,
  useDataTable,
  type DataTableColumn,
} from '@/components/data-table';
import { StatusPill, type StatusTone } from '@/components/common/status-pill';
import { DeleteConfirmDialog } from '@/components/common/delete-confirm-dialog';
import { InlineEmptyState } from '@/components/dashboard/empty-state';
import {
  Camera,
  FileText,
  FolderOpen,
  Mic,
  Sparkles,
  Download,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { useQueryClient } from '@tanstack/react-query';
import { PageGrid, MainContent } from '@/components/layout/page-grid-layout';
import { Section } from '@/components/common/section';
import {
  usePhotos,
  useDocuments,
  useDeletePhoto,
  useDeleteDocument,
  standalonePhotoDownloadUrlQuery,
  documentDownloadUrlQuery,
  useHives,
  useApiaryAudio,
  useDeleteApiaryAudio,
  useStartPendingAnalysis,
  useStartInspectionAudioAi,
} from '@/api/hooks';
import { useApiary } from '@/hooks/use-apiary';
import {
  PhotoResponse,
  DocumentResponse,
  ApiaryAudioResponse,
  TranscriptionStatus,
} from 'shared-schemas';

type FileType = 'all' | 'photos' | 'documents' | 'audio';
type DeletingItem =
  | { type: 'photo'; item: PhotoResponse }
  | { type: 'document'; item: DocumentResponse }
  | { type: 'audio'; item: ApiaryAudioResponse }
  | null;

/**
 * Opens a photo or document in a new tab. The signed URL is requested on
 * click, not per row, so a page of files does not cost a request each.
 */
function DownloadButton({
  type,
  id,
}: {
  readonly type: 'photo' | 'document';
  readonly id: string;
}) {
  const { t } = useTranslation('common');
  const queryClient = useQueryClient();
  const [isOpening, setIsOpening] = useState(false);

  const handleClick = async () => {
    // Open the tab while the click is still the active user gesture; after
    // the request the browser would treat it as a pop-up.
    const tab = window.open('', '_blank');
    setIsOpening(true);
    try {
      const { downloadUrl } =
        type === 'photo'
          ? await queryClient.fetchQuery(standalonePhotoDownloadUrlQuery(id))
          : await queryClient.fetchQuery(documentDownloadUrlQuery(id));
      if (tab) tab.location.href = downloadUrl;
      else window.location.assign(downloadUrl);
    } catch {
      tab?.close();
      toast.error(t('messages.errorOccurred'));
    } finally {
      setIsOpening(false);
    }
  };

  return (
    <Button
      variant="ghost"
      size="icon"
      className="size-7"
      aria-label={t('files.download')}
      title={t('files.download')}
      disabled={isOpening}
      onClick={handleClick}
    >
      <Download className="size-3.5" />
    </Button>
  );
}

function SendToAiButton({
  inspectionId,
  audioId,
  disabled,
  label,
}: {
  inspectionId: string;
  audioId: string;
  disabled: boolean;
  label: string;
}) {
  const mutation = useStartInspectionAudioAi(inspectionId, audioId);
  return (
    <Button
      variant="ghost"
      size="icon"
      className="size-7 text-honey-foreground hover:text-honey-foreground"
      aria-label={label}
      title={label}
      disabled={disabled || mutation.isPending}
      onClick={() => mutation.mutate()}
    >
      <Sparkles className="size-3.5" />
    </Button>
  );
}

function deriveAudioStatus(
  t: (key: string) => string,
  transcription: TranscriptionStatus,
  analysis: TranscriptionStatus,
): { label: string; tone: StatusTone } {
  if (transcription !== 'COMPLETED') {
    if (transcription === 'PROCESSING')
      return {
        label: t('files.audioStatus.transcribing'),
        tone: 'info',
      };
    if (transcription === 'PENDING')
      return { label: t('files.audioStatus.queued'), tone: 'warning' };
    if (transcription === 'FAILED')
      return { label: t('files.audioStatus.failed'), tone: 'danger' };
    return {
      label: t('files.audioStatus.notTranscribed'),
      tone: 'neutral',
    };
  }
  if (analysis === 'COMPLETED')
    return { label: t('files.audioStatus.ready'), tone: 'success' };
  if (analysis === 'PROCESSING')
    return { label: t('files.audioStatus.analyzing'), tone: 'info' };
  if (analysis === 'PENDING')
    return { label: t('files.audioStatus.queued'), tone: 'warning' };
  if (analysis === 'FAILED')
    return {
      label: t('files.audioStatus.analysisFailed'),
      tone: 'danger',
    };
  return { label: t('files.audioStatus.transcribed'), tone: 'info' };
}

const isPendingForBulk = (a: ApiaryAudioResponse) =>
  a.transcriptionStatus === 'NONE' || a.transcriptionStatus === 'FAILED';

const isAudioBusy = (a: ApiaryAudioResponse) =>
  a.transcriptionStatus === 'PENDING' ||
  a.transcriptionStatus === 'PROCESSING' ||
  a.analysisStatus === 'PENDING' ||
  a.analysisStatus === 'PROCESSING';

type FileRow = {
  id: string;
  type: 'photo' | 'document' | 'audio';
  name: string;
  fileName: string;
  hiveId: string | null;
  hiveName: string | null;
  apiaryName: string | null;
  date: string;
  fileSize: number;
  raw: PhotoResponse | DocumentResponse | ApiaryAudioResponse;
};

const formatFileSize = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
};

const TYPE_ICON = { photo: Camera, document: FileText, audio: Mic } as const;
const DELETE_TITLE_KEY = {
  photo: 'photo.deleteTitle',
  document: 'document.deleteTitle',
  audio: 'files.audioDeleteTitle',
} as const;
const TYPE_LABEL_KEY = {
  photo: 'files.photos',
  document: 'files.documents',
  audio: 'files.audio',
} as const;

const audioStatus = (row: FileRow, t: (key: string) => string) => {
  if (row.type !== 'audio') return null;
  const audio = row.raw as ApiaryAudioResponse;
  return deriveAudioStatus(t, audio.transcriptionStatus, audio.analysisStatus);
};

const toDeletingItem = (row: FileRow): DeletingItem => {
  if (row.type === 'photo') {
    return { type: 'photo', item: row.raw as PhotoResponse };
  }
  if (row.type === 'document') {
    return { type: 'document', item: row.raw as DocumentResponse };
  }
  return { type: 'audio', item: row.raw as ApiaryAudioResponse };
};

function FileRowActions({
  row,
  onDelete,
}: {
  readonly row: FileRow;
  readonly onDelete: (item: DeletingItem) => void;
}) {
  const { t } = useTranslation('common');
  const audio = row.type === 'audio' ? (row.raw as ApiaryAudioResponse) : null;
  return (
    <div className="flex items-center justify-end gap-1">
      {audio && (
        <SendToAiButton
          inspectionId={audio.inspectionId}
          audioId={audio.id}
          disabled={isAudioBusy(audio)}
          label={t('files.sendToAi')}
        />
      )}
      {row.type !== 'audio' && <DownloadButton type={row.type} id={row.id} />}
      <Button
        variant="ghost"
        size="icon"
        className="size-7 text-destructive hover:text-destructive"
        aria-label={t('actions.delete')}
        title={t('actions.delete')}
        onClick={() => onDelete(toDeletingItem(row))}
      >
        <Trash2 className="size-3.5" />
      </Button>
    </div>
  );
}

const MD_ONLY = 'hidden md:table-cell';

const Dash = () => <span className="text-muted-foreground">—</span>;

const useFileColumns = ({
  showApiary,
  showStatus,
  onDelete,
}: {
  showApiary: boolean;
  showStatus: boolean;
  onDelete: (item: DeletingItem) => void;
}) => {
  const { t } = useTranslation('common');
  const { formatDate } = useDateFormat();
  return useMemo(() => {
    const mdOnly = {
      headerClassName: MD_ONLY,
      cellClassName: `${MD_ONLY} text-sm`,
    };
    const all: (DataTableColumn<FileRow> | false)[] = [
      {
        id: 'icon',
        header: <span className="sr-only">{t('files.type')}</span>,
        meta: { cellClassName: 'w-10' },
        cell: ({ row }) => {
          const Icon = TYPE_ICON[row.type];
          return <Icon aria-hidden className="size-4 text-muted-foreground" />;
        },
      },
      {
        id: 'name',
        header: t('files.name'),
        // Both lines of the cell, so the search matches the file name too.
        accessorFn: row =>
          row.name === row.fileName ? row.name : `${row.name} ${row.fileName}`,
        cell: ({ row }) => (
          <>
            <div className="max-w-[200px] truncate text-sm font-medium">
              {row.name}
            </div>
            <div className="max-w-[200px] truncate text-xs text-muted-foreground">
              {row.fileName}
            </div>
          </>
        ),
      },
      {
        id: 'type',
        header: t('files.type'),
        accessorFn: row => t(TYPE_LABEL_KEY[row.type]),
        enableGlobalFilter: false,
        meta: mdOnly,
      },
      {
        id: 'hive',
        header: t('files.hive'),
        accessorFn: row => row.hiveName,
        meta: mdOnly,
        cell: ({ row }) => row.hiveName ?? <Dash />,
      },
      showApiary && {
        id: 'apiary',
        header: t('files.apiary'),
        accessorFn: row => row.apiaryName,
        meta: mdOnly,
        cell: ({ row }) => row.apiaryName ?? <Dash />,
      },
      {
        id: 'date',
        header: t('time.date'),
        accessorFn: row => new Date(row.date),
        sortDescFirst: true,
        meta: { cellClassName: 'text-sm' },
        cell: ({ row }) => formatDate(row.date),
      },
      showStatus && {
        id: 'status',
        header: t('files.status'),
        accessorFn: row => audioStatus(row, t)?.label,
        enableGlobalFilter: false,
        meta: mdOnly,
        cell: ({ row }) => {
          const status = audioStatus(row, t);
          return status ? (
            <StatusPill size="sm" tone={status.tone}>
              {status.label}
            </StatusPill>
          ) : (
            <Dash />
          );
        },
      },
      {
        id: 'size',
        header: t('files.size'),
        accessorFn: row => row.fileSize,
        enableGlobalFilter: false,
        sortDescFirst: true,
        meta: { ...mdOnly, align: 'right' },
        cell: ({ row }) => formatFileSize(row.fileSize),
      },
      {
        id: 'actions',
        header: <span className="sr-only">{t('actions.actions')}</span>,
        meta: { cellClassName: 'w-28' },
        cell: ({ row }) => <FileRowActions row={row} onDelete={onDelete} />,
      },
    ];
    return all.filter(column => column !== false);
  }, [t, formatDate, showApiary, showStatus, onDelete]);
};

export function FilesPage() {
  const { t } = useTranslation('common');
  const { activeApiaryId, viewAllApiaries, apiaries } = useApiary();
  // In the all-apiaries view the lists span every apiary the user can access;
  // otherwise they are filtered to the selected apiary.
  const scopeApiaryId = viewAllApiaries ? undefined : activeApiaryId;
  const hasScope = viewAllApiaries || !!activeApiaryId;
  const audioScope = viewAllApiaries ? 'all' : activeApiaryId;
  const [fileType, setFileType] = useState<FileType>('all');
  const [hiveFilter, setHiveFilter] = useState<string>('all');
  const [deletingItem, setDeletingItem] = useState<DeletingItem>(null);

  const { data: photos, isLoading: photosLoading } = usePhotos(
    scopeApiaryId ? { apiaryId: scopeApiaryId } : undefined,
    { enabled: hasScope },
  );
  const { data: documents, isLoading: documentsLoading } = useDocuments(
    scopeApiaryId ? { apiaryId: scopeApiaryId } : undefined,
    { enabled: hasScope },
  );
  const { data: audio, isLoading: audioLoading } = useApiaryAudio(audioScope, {
    enabled: hasScope,
  });
  const { data: hives } = useHives();
  const deletePhotoMutation = useDeletePhoto();
  const deleteDocumentMutation = useDeleteDocument();
  const deleteAudioMutation = useDeleteApiaryAudio(audioScope);
  const startPendingAnalysis = useStartPendingAnalysis(audioScope);

  const rows = useMemo<FileRow[]>(() => {
    const hiveById = new Map((hives ?? []).map(hive => [hive.id, hive]));
    const apiaryNameById = new Map(
      (apiaries ?? []).map(apiary => [apiary.id, apiary.name]),
    );
    const names = (hiveId: string | null, apiaryId: string | null) => ({
      hiveName: (hiveId && hiveById.get(hiveId)?.name) || null,
      apiaryName: (apiaryId && apiaryNameById.get(apiaryId)) || null,
    });
    const result: FileRow[] = [];

    if (fileType === 'all' || fileType === 'photos') {
      for (const p of photos ?? []) {
        result.push({
          id: p.id,
          type: 'photo',
          name: p.caption || p.fileName,
          fileName: p.fileName,
          hiveId: p.hiveId,
          ...names(p.hiveId, p.apiaryId),
          date: p.date,
          fileSize: p.fileSize,
          raw: p,
        });
      }
    }

    if (fileType === 'all' || fileType === 'documents') {
      for (const d of documents ?? []) {
        result.push({
          id: d.id,
          type: 'document',
          name: d.title,
          fileName: d.fileName,
          hiveId: d.hiveId,
          ...names(d.hiveId, d.apiaryId),
          date: d.date,
          fileSize: d.fileSize,
          raw: d,
        });
      }
    }

    if (fileType === 'all' || fileType === 'audio') {
      for (const a of audio ?? []) {
        result.push({
          id: a.id,
          type: 'audio',
          name: a.fileName,
          fileName: a.fileName,
          hiveId: a.hiveId,
          // Audio has no apiary of its own; resolve it through the hive.
          ...names(a.hiveId, hiveById.get(a.hiveId)?.apiaryId ?? null),
          date: a.inspectionDate,
          fileSize: a.fileSize,
          raw: a,
        });
      }
    }

    return hiveFilter === 'all'
      ? result
      : result.filter(row => row.hiveId === hiveFilter);
  }, [photos, documents, audio, hives, apiaries, fileType, hiveFilter]);

  const columns = useFileColumns({
    showApiary: viewAllApiaries,
    showStatus: fileType === 'all' || fileType === 'audio',
    onDelete: setDeletingItem,
  });
  const table = useDataTable({
    data: rows,
    columns,
    getRowId: row => `${row.type}-${row.id}`,
    features: { sorting: true, filtering: true, pagination: true },
    initialState: { sorting: [{ id: 'date', desc: true }] },
  });

  const pendingAudioCount = useMemo(
    () => (audio ?? []).filter(isPendingForBulk).length,
    [audio],
  );
  const showBulkAiButton =
    (fileType === 'all' || fileType === 'audio') && pendingAudioCount > 0;

  const handleDeleteConfirm = async () => {
    if (!deletingItem) return;
    try {
      if (deletingItem.type === 'photo') {
        await deletePhotoMutation.mutateAsync(deletingItem.item.id);
        toast.success(t('photo.deleted'));
      } else if (deletingItem.type === 'document') {
        await deleteDocumentMutation.mutateAsync(deletingItem.item.id);
        toast.success(t('document.deleted'));
      } else {
        await deleteAudioMutation.mutateAsync({
          inspectionId: deletingItem.item.inspectionId,
          audioId: deletingItem.item.id,
        });
        toast.success(t('files.audioDeleted'));
      }
      setDeletingItem(null);
    } catch {
      toast.error(t('messages.errorOccurred'));
    }
  };

  const handleSendAll = async () => {
    try {
      const result = await startPendingAnalysis.mutateAsync();
      toast.success(t('files.sentToAi', { count: result.started }));
    } catch {
      toast.error(t('messages.errorOccurred'));
    }
  };

  const isLoading = photosLoading || documentsLoading || audioLoading;
  // "Nothing matches" only when the filters hide files that do exist.
  const hasAnyFiles =
    (photos?.length ?? 0) + (documents?.length ?? 0) + (audio?.length ?? 0) > 0;
  const isFiltered =
    hasAnyFiles && (fileType !== 'all' || hiveFilter !== 'all');
  const clearFilters = () => {
    setFileType('all');
    setHiveFilter('all');
  };
  const isDeleting =
    deletePhotoMutation.isPending ||
    deleteDocumentMutation.isPending ||
    deleteAudioMutation.isPending;

  return (
    <PageGrid>
      <MainContent>
        <Section title={t('files.title')}>
          <DataTable
            table={table}
            isLoading={isLoading}
            searchPlaceholder={t('files.search')}
            emptyState={
              isFiltered ? (
                <InlineEmptyState
                  icon={<FolderOpen />}
                  message={t('table.noMatches')}
                >
                  <Button variant="outline" size="sm" onClick={clearFilters}>
                    {t('table.clearFilters')}
                  </Button>
                </InlineEmptyState>
              ) : (
                <InlineEmptyState
                  icon={<FolderOpen />}
                  message={t('files.noFiles')}
                />
              )
            }
            toolbar={
              <>
                <Select
                  value={fileType}
                  onValueChange={v => setFileType(v as FileType)}
                >
                  <SelectTrigger className="w-36" aria-label={t('files.type')}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="all">{t('files.allFiles')}</SelectItem>
                    <SelectItem value="photos">{t('files.photos')}</SelectItem>
                    <SelectItem value="documents">
                      {t('files.documents')}
                    </SelectItem>
                    <SelectItem value="audio">{t('files.audio')}</SelectItem>
                  </SelectContent>
                </Select>

                {hives && hives.length > 0 && (
                  <Select value={hiveFilter} onValueChange={setHiveFilter}>
                    <SelectTrigger
                      className="w-40"
                      aria-label={t('files.filterByHive')}
                    >
                      <SelectValue placeholder={t('files.filterByHive')} />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="all">
                        {t('timeline.allHives')}
                      </SelectItem>
                      {hives.map(hive => (
                        <SelectItem key={hive.id} value={hive.id}>
                          {hive.name}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                )}

                {showBulkAiButton && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="ml-auto"
                    disabled={startPendingAnalysis.isPending}
                    onClick={handleSendAll}
                  >
                    <Sparkles className="mr-1 size-3.5" />
                    {t('files.sendAllPending', { count: pendingAudioCount })}
                  </Button>
                )}
              </>
            }
          />
        </Section>
      </MainContent>

      <DeleteConfirmDialog
        open={!!deletingItem}
        onOpenChange={open => !open && setDeletingItem(null)}
        onConfirm={handleDeleteConfirm}
        isPending={isDeleting}
        title={t(DELETE_TITLE_KEY[deletingItem?.type ?? 'audio'])}
        description={t('messages.confirmDelete')}
      />
    </PageGrid>
  );
}

export default FilesPage;
