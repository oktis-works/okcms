/**
 * FieldSettings — painel de configurações de um Field/Subfield.
 *
 * Renderiza seções comuns (General, Validation, Presentation, Conditional
 * Logic) e configurações específicas do tipo a partir do defaultSettings do
 * registry, de forma genérica (evita condicionais gigantescas por tipo).
 */

import { useState } from 'react';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Switch } from '@/components/ui/switch';
import {
  getFieldType,
  COMMON_SETTINGS_SECTIONS,
  type CommonSettingsSection,
} from '@/lib/field-registry';
import { Plus, Trash2 } from 'lucide-react';

interface FieldSettingsProps {
  type: string;
  settings: Record<string, unknown>;
  onChange: (settings: Record<string, unknown>) => void;
  choices?: Array<{
    id: string;
    label: string;
    value: string;
    isDefault: boolean;
    sortOrder: number;
  }>;
  onChoicesChange?: (choices: FieldSettingsProps['choices']) => void;
  supportsConditions?: boolean;
  conditionalLogic: Array<{ field: string; operator: string; value: unknown }>;
  onConditionalLogicChange: (v: Array<{ field: string; operator: string; value: unknown }>) => void;
  disabled?: boolean;
}

export function FieldSettings({
  type,
  settings,
  onChange,
  choices,
  onChoicesChange,
  supportsConditions,
  conditionalLogic,
  onConditionalLogicChange,
  disabled = false,
}: FieldSettingsProps) {
  const fieldDef = getFieldType(type);
  const [activeSection, setActiveSection] = useState<CommonSettingsSection>(
    fieldDef?.commonSections?.[0] ?? COMMON_SETTINGS_SECTIONS[0],
  );

  const update = (key: string, value: unknown) => {
    onChange({ ...settings, [key]: value });
  };

  const commonSections = fieldDef?.commonSections ?? COMMON_SETTINGS_SECTIONS;

  const str = (v: unknown) => String(v ?? '');

  return (
    <div className="space-y-4">
      {commonSections.length > 0 && (
        <Tabs
          defaultValue={commonSections[0]}
          value={activeSection}
          onValueChange={(v) => setActiveSection(v as CommonSettingsSection)}
          className="w-full"
        >
          <TabsList className="w-full border-b">
            {commonSections.map((section) => (
              <TabsTrigger
                key={section}
                value={section}
                onClick={() => setActiveSection(section)}
                className="flex-1 px-3 py-2 text-sm font-medium transition-colors"
              >
                {sectionLabel(section)}
              </TabsTrigger>
            ))}
          </TabsList>

          {commonSections.includes('general') && (
            <TabsContent value="general" className="p-0 space-y-3">
              <SettingRow label="Field Label" hint="Nome exibido no formulário.">
                <Input
                  disabled={disabled}
                  value={str(settings.name)}
                  onChange={(e) => update('name', e.target.value)}
                />
              </SettingRow>
              <SettingRow
                label="Field Name"
                hint="Identificador técnico, único no escopo."
              >
                <Input
                  disabled={disabled}
                  value={str(settings.fieldName)}
                  onChange={(e) => update('fieldName', e.target.value)}
                />
              </SettingRow>
              <SettingRow label="Default Value" hint="Valor padrão.">
                <Input
                  disabled={disabled}
                  value={str(settings.defaultValue)}
                  onChange={(e) => update('defaultValue', e.target.value)}
                />
              </SettingRow>
              <SettingRow label="Instructions" hint="Texto de ajuda abaixo do campo.">
                <Textarea
                  disabled={disabled}
                  value={str(settings.instructions)}
                  onChange={(e) => update('instructions', e.target.value)}
                  className="h-24"
                />
              </SettingRow>
              <SettingRow label="Required">
                <Checkbox
                  disabled={disabled}
                  checked={settings.isRequired === true}
                  onCheckedChange={(v) => update('isRequired', v === true)}
                />
              </SettingRow>
            </TabsContent>
          )}

          {commonSections.includes('validation') && (
            <TabsContent value="validation" className="p-0 space-y-3">
              <SettingRow label="Minimum" hint="Valor mínimo.">
                <Input
                  type="number"
                  disabled={disabled}
                  value={str(
                    settings.minimumValue ??
                    settings.minimumLength ??
                    settings.minimumRows,
                  )}
                  onChange={(e) => {
                    const v = e.target.value === '' ? undefined : Number(e.target.value);
                    if (settings.minimumValue !== undefined) update('minimumValue', v);
                    else if (settings.minimumLength !== undefined)
                      update('minimumLength', v);
                    else update('minimumRows', v);
                  }}
                />
              </SettingRow>
              <SettingRow label="Maximum" hint="Valor máximo.">
                <Input
                  type="number"
                  disabled={disabled}
                  value={str(
                    settings.maximumValue ??
                    settings.maximumLength ??
                    settings.maximumRows,
                  )}
                  onChange={(e) => {
                    const v = e.target.value === '' ? undefined : Number(e.target.value);
                    if (settings.maximumValue !== undefined) update('maximumValue', v);
                    else if (settings.maximumLength !== undefined)
                      update('maximumLength', v);
                    else update('maximumRows', v);
                  }}
                />
              </SettingRow>
              <SettingRow label="Allowed File Types" hint="Ex: jpg,png,pdf (vazio = todos).">
                <Input
                  disabled={disabled}
                  value={Array.isArray(settings.allowedFileTypes)
                    ? settings.allowedFileTypes.join(',')
                    : str(settings.allowedFileTypes)}
                  onChange={(e) =>
                    update(
                      'allowedFileTypes',
                      e.target.value.split(',').map((s) => s.trim()).filter(Boolean),
                    )
                  }
                />
              </SettingRow>
              <SettingRow label="Minimum Length" hint="Tamanho mínimo de caracteres.">
                <Input
                  type="number"
                  disabled={disabled}
                  value={str(settings.minimumLength)}
                  onChange={(e) =>
                    update(
                      'minimumLength',
                      e.target.value === '' ? undefined : Number(e.target.value),
                    )
                  }
                />
              </SettingRow>
              <SettingRow label="Maximum Length" hint="Tamanho máximo de caracteres.">
                <Input
                  type="number"
                  disabled={disabled}
                  value={str(settings.maximumLength)}
                  onChange={(e) =>
                    update(
                      'maximumLength',
                      e.target.value === '' ? undefined : Number(e.target.value),
                    )
                  }
                />
              </SettingRow>
            </TabsContent>
          )}

          {commonSections.includes('presentation') && (
            <TabsContent value="presentation" className="p-0 space-y-3">
              <SettingRow label="Placeholder Text" hint="Texto de exemplo dentro do input.">
                <Input
                  disabled={disabled}
                  value={str(settings.placeholder)}
                  onChange={(e) => update('placeholder', e.target.value)}
                />
              </SettingRow>
              <SettingRow label="Prepend" hint="Texto antes do input.">
                <Input
                  disabled={disabled}
                  value={str(settings.prepend)}
                  onChange={(e) => update('prepend', e.target.value)}
                />
              </SettingRow>
              <SettingRow label="Append" hint="Texto depois do input.">
                <Input
                  disabled={disabled}
                  value={str(settings.append)}
                  onChange={(e) => update('append', e.target.value)}
                />
              </SettingRow>
              <SettingRow label="Wrapper Width" hint="Largura do contêiner do campo.">
                <Select
                  disabled={disabled}
                  value={str(settings.wrapperWidth)}
                  onValueChange={(v) => update('wrapperWidth', v === '' ? null : v)}
                >
                  <SelectTrigger className="w-[140px]"><SelectValue placeholder="Auto" /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="">Auto</SelectItem>
                    <SelectItem value="full">Full (100%)</SelectItem>
                    <SelectItem value="half">1/2</SelectItem>
                    <SelectItem value="third">1/3</SelectItem>
                    <SelectItem value="quarter">1/4</SelectItem>
                  </SelectContent>
                </Select>
              </SettingRow>
              <SettingRow label="Wrapper Class" hint="Classe CSS personalizada.">
                <Input
                  disabled={disabled}
                  value={str(settings.wrapperClass)}
                  onChange={(e) => update('wrapperClass', e.target.value)}
                />
              </SettingRow>
              <SettingRow label="Field Visibility">
                <Select
                  disabled={disabled}
                  value={str(settings.fieldVisibility ?? 'visible')}
                  onValueChange={(v) => update('fieldVisibility', v)}
                >
                  <SelectTrigger className="w-[140px]"><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="visible">Visible</SelectItem>
                    <SelectItem value="hidden">Hidden</SelectItem>
                    <SelectItem value="admin_only">Admin only</SelectItem>
                  </SelectContent>
                </Select>
              </SettingRow>
            </TabsContent>
          )}

          {commonSections.includes('conditionalLogic') &&
            supportsConditions &&
            fieldDef?.supportsConditions && (
              <TabsContent value="conditionalLogic" className="p-0 space-y-3">
                <ConditionalLogicBuilder
                  logic={conditionalLogic}
                  onChange={onConditionalLogicChange}
                  disabled={disabled}
                />
              </TabsContent>
            )}
        </Tabs>
      )}

      {/* Type-specific settings */}
      {fieldDef && (
        <>
          <Separator>Type-specific settings</Separator>
          <div className="grid gap-3 sm:grid-cols-2">
            {Object.entries(fieldDef.defaultSettings).map(([key, defaultValue]) => {
              const commonKeys = [
                'name', 'fieldName', 'defaultValue', 'instructions', 'isRequired',
                'minimumValue', 'maximumValue', 'minimumLength', 'maximumLength', 'minimumRows',
                'maximumRows', 'allowedFileTypes', 'placeholder', 'prepend', 'append',
                'wrapperWidth', 'wrapperClass', 'fieldVisibility',
              ];
              if (commonKeys.includes(key)) return null;
              return (
                <SettingRow key={key} label={settingLabel(key)} hint={settingHint(key)}>
                  {renderSettingInput(
                    key,
                    settings[key] ?? defaultValue,
                    (v) => update(key, v),
                    disabled,
                  )}
                </SettingRow>
              );
            })}
          </div>
        </>
      )}

      {/* Choices editor for choice-based types */}
      {choices !== undefined && onChoicesChange && (
        <>
          <Separator>Choices</Separator>
          <ChoiceEditor
            choices={choices}
            onChange={onChoicesChange}
            disabled={disabled}
          />
        </>
      )}

      <Alert variant="default" className="mt-4">
        <AlertTitle>Note</AlertTitle>
        <AlertDescription>
          IDs de campo são estáveis (UUID) e não mudam ao mover, duplicar ou reordenar.
          A numeração (1, 2, 3…) é derivada da ordenação persistida.
        </AlertDescription>
      </Alert>
    </div>
  );
}

function sectionLabel(section: CommonSettingsSection) {
  switch (section) {
    case 'general': return 'General';
    case 'validation': return 'Validation';
    case 'presentation': return 'Presentation';
    case 'conditionalLogic': return 'Conditional Logic';
    default: return section;
  }
}

function SettingRow({ children, label, hint }: { children: React.ReactNode; label?: string; hint?: string }) {
  return (
    <div className="space-y-1">
      {label && (
        <div className="flex items-center justify-between">
          <Label className="text-sm font-medium text-foreground">{label}</Label>
          {hint && <span className="text-xs text-muted-foreground">{hint}</span>}
        </div>
      )}
      <div className="flex items-center gap-2">{children}</div>
    </div>
  );
}

function settingLabel(key: string) {
  return key
    .split('_')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ');
}

function settingHint(key: string) {
  const hints: Record<string, string> = {
    rows: 'Number of text area rows.',
    newLines: 'How new lines are handled.',
    characterLimit: 'Enable a maximum character limit.',
    stepSize: 'Increment between values.',
    ui: 'Show as a toggle UI.',
    uiOnText: 'Text when ON.',
    uiOffText: 'Text when OFF.',
    allowNull: 'Allow empty/null value.',
    multiple: 'Allow multiple selections.',
    returnFormat: 'Format of the returned value.',
    selectSize: 'Number of visible options.',
    library: 'Media library source.',
    previewSize: 'Image preview size.',
    displayFormat: 'Format shown to the user.',
    firstDay: 'First day of the week (0=Sunday).',
    enableOpacity: 'Allow alpha channel in color.',
    centerLatitude: 'Map center latitude.',
    centerLongitude: 'Map center longitude.',
    zoom: 'Default zoom level.',
    height: 'Height in pixels.',
    iconLibrary: 'Icon library to use.',
    postType: 'Content type to query.',
    taxonomy: 'Taxonomy to query.',
    filters: 'Filtering method.',
    elements: 'Elements shown per item.',
    fieldType: 'Field type for taxonomy.',
    addTerm: 'Allow adding new terms.',
    saveTerms: 'Save terms to taxonomy.',
    loadTerms: 'Load terms on edit.',
    role: 'User role filter.',
    layout: 'Layout of the container.',
    buttonLabel: 'Button label for adding.',
    collapsed: 'Start collapsed.',
    minimumLayouts: 'Minimum number of layouts.',
    maximumLayouts: 'Maximum number of layouts.',
    prefixFieldLabels: 'Prefix cloned field labels.',
    prefixFieldNames: 'Prefix cloned field names.',
    cloneSource: 'Source group to clone from.',
    display: 'Display mode.',
  };
  return hints[key];
}

function renderSettingInput(
  key: string,
  value: unknown,
  onChange: (v: unknown) => void,
  disabled: boolean,
): React.ReactNode {
  const isBool = typeof value === 'boolean';
  const isNum = typeof value === 'number';
  const isStr = typeof value === 'string';

  if (isBool) {
    return (
      <Checkbox
        disabled={disabled}
        checked={value === true}
        onCheckedChange={(v) => onChange(v === true)}
      />
    );
  }

  if (isNum) {
    return (
      <Input
        type="number"
        disabled={disabled}
        value={String(value)}
        onChange={(e) => onChange(e.target.value === '' ? undefined : Number(e.target.value))}
      />
    );
  }

  const enumKeys = [
    'ui', 'layout', 'library', 'returnFormat', 'fieldType', 'tabs', 'toolbar',
    'newLines', 'filters', 'placement', 'display',
  ];
  if (enumKeys.includes(key) && isStr) {
    const options = enumOptions(key);
    return (
      <Select
        disabled={disabled}
        value={String(value)}
        onValueChange={(v) => onChange(v ?? '')}
      >
        <SelectTrigger className="w-full"><SelectValue /></SelectTrigger>
        <SelectContent>
          {options.map((o) => (
            <SelectItem key={o} value={o}>{o}</SelectItem>
          ))}
        </SelectContent>
      </Select>
    );
  }

  return (
    <Input
      disabled={disabled}
      value={isStr ? value : ''}
      onChange={(e) => onChange(e.target.value)}
    />
  );
}

function enumOptions(key: string): string[] {
  const map: Record<string, string[]> = {
    ui: ['select', 'radio'],
    layout: ['vertical', 'horizontal', 'block', 'table', 'row'],
    library: ['all', 'image'],
    returnFormat: ['value', 'label', 'both', 'array', 'url', 'id', 'object'],
    tabs: ['all', 'visual', 'text'],
    toolbar: ['full', 'basic'],
    newLines: ['wp_auto_p', 'br', 'nl2br', 'preserve'],
    filters: ['search', 'post_type', 'none'],
    placement: ['top', 'bottom', 'left', 'right'],
    display: ['group', 'seamless', 'default'],
    fieldType: ['select', 'checkbox', 'radio', 'multi_select'],
  };
  return map[key] ?? [];
}

// ---------------------------------------------------------------------------
// Conditional Logic Builder
// ---------------------------------------------------------------------------

const CONDITIONAL_OPERATORS = [
  { value: 'eq', label: 'is equal to' },
  { value: 'neq', label: 'is not equal to' },
  { value: 'contains', label: 'contains' },
  { value: 'not_contains', label: 'does not contain' },
  { value: 'gt', label: 'is greater than' },
  { value: 'lt', label: 'is less than' },
  { value: 'empty', label: 'is empty' },
  { value: 'not_empty', label: 'is not empty' },
] as const;

interface ConditionalLogicBuilderProps {
  logic: Array<{ field: string; operator: string; value: unknown }>;
  onChange: (v: Array<{ field: string; operator: string; value: unknown }>) => void;
  disabled?: boolean;
}

function ConditionalLogicBuilder({
  logic,
  onChange,
  disabled = false,
}: ConditionalLogicBuilderProps) {
  const [logicState, setLogicState] = useState(logic);
  const [combination, setCombinationState] = useState<'AND' | 'OR'>('AND');

  const setCombination = (v: 'AND' | 'OR') => {
    setCombinationState(v);
  };

  const addRule = () => {
    const next = [...logicState, { field: '', operator: 'eq', value: '' }];
    setLogicState(next);
    onChange(next);
  };

  const updateRule = (index: number, key: 'field' | 'operator' | 'value', value: unknown) => {
    const next = [...logicState];
    next[index] = { ...next[index], [key]: value };
    setLogicState(next);
    onChange(next);
  };

  const removeRule = (index: number) => {
    const next = logicState.filter((_, i) => i !== index);
    setLogicState(next);
    onChange(next);
  };

  return (
    <div className="space-y-3 border rounded-lg p-3 bg-muted/50">
      <div className="flex items-center justify-between">
        <Label className="text-sm font-medium">Conditional Logic</Label>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">Match: </span>
          <Select value={combination} onValueChange={setCombination} disabled={disabled}>
            <SelectTrigger className="w-[70px]"><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="AND">AND</SelectItem>
              <SelectItem value="OR">OR</SelectItem>
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className="flex items-center gap-2 text-xs">
        <Switch
          disabled={disabled}
          checked={logicState.length > 0}
          onCheckedChange={(v) => {
            if (!v) { setLogicState([]); onChange([]); }
          }}
        />
        <span>Enable Conditional Logic</span>
      </div>

      {logicState.length === 0 ? (
        <p className="text-xs text-muted-foreground italic">No conditions. Field always shows.</p>
      ) : (
        <div className="space-y-2">
          {logicState.map((rule, index) => (
            <div key={index} className="flex items-center gap-2">
              <Select
                disabled={disabled}
                value={rule.field}
                onValueChange={(v) => updateRule(index, 'field', v)}
              >
                <SelectTrigger className="w-[150px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  <SelectItem value="">-- Select field --</SelectItem>
                </SelectContent>
              </Select>
              <Select
                disabled={disabled}
                value={rule.operator}
                onValueChange={(v) => updateRule(index, 'operator', v)}
              >
                <SelectTrigger className="w-[120px]"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {CONDITIONAL_OPERATORS.map((op) => (
                    <SelectItem key={op.value} value={op.value}>{op.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <Input
                disabled={disabled}
                value={strUnknown(rule.value)}
                onChange={(e) => updateRule(index, 'value', e.target.value)}
                placeholder="Value"
                className="flex-1"
              />
              <button
                type="button"
                onClick={() => removeRule(index)}
                disabled={disabled}
                className="p-1 text-destructive hover:bg-destructive/10 rounded"
                aria-label="Remove condition"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
          <button
            type="button"
            onClick={addRule}
            disabled={disabled}
            className="text-xs flex items-center gap-1 text-primary underline underline-offset-4"
            aria-label="Add condition"
          >
            <Plus className="h-3 w-3" /> Add condition
          </button>
        </div>
      )}
    </div>
  );
}

function strUnknown(v: unknown): string {
  return v == null ? '' : String(v);
}

// ---------------------------------------------------------------------------
// Choice Editor
// ---------------------------------------------------------------------------

interface ChoiceEditorProps {
  choices: Array<{
    id: string;
    label: string;
    value: string;
    isDefault: boolean;
    sortOrder: number;
  }>;
  onChange: (choices: ChoiceEditorProps['choices']) => void;
  disabled?: boolean;
}

export function ChoiceEditor({ choices, onChange, disabled = false }: ChoiceEditorProps) {
  const [items, setItems] = useState(choices);

  const addChoice = () => {
    const next = [
      ...items,
      {
        id: `choice-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        label: '',
        value: '',
        isDefault: false,
        sortOrder: items.length,
      },
    ];
    setItems(next);
    onChange(next);
  };

  const updateChoice = (index: number, key: 'label' | 'value' | 'isDefault', value: unknown) => {
    const next = [...items];
    next[index] = { ...next[index], [key]: value };
    setItems(next);
    onChange(next);
  };

  const removeChoice = (index: number) => {
    const next = items.filter((_, i) => i !== index);
    setItems(next);
    onChange(next);
  };

  return (
    <div className="space-y-3">
      <div className="flex items-center justify-between">
        <Label className="text-sm font-medium">Choices</Label>
        <button
          type="button"
          onClick={addChoice}
          disabled={disabled}
          className="text-xs flex items-center gap-1 text-primary underline underline-offset-4"
        >
          <Plus className="h-3 w-3" /> Add choice
        </button>
      </div>

      {items.length === 0 ? (
        <p className="text-xs text-muted-foreground italic">No choices yet.</p>
      ) : (
        <div className="space-y-2">
          {items.map((choice, index) => (
            <div key={index} className="flex items-center gap-2 border rounded-lg p-2">
              <Input
                disabled={disabled}
                value={choice.label}
                onChange={(e) => updateChoice(index, 'label', e.target.value)}
                placeholder="Label"
                className="flex-1"
              />
              <Input
                disabled={disabled}
                value={choice.value}
                onChange={(e) => updateChoice(index, 'value', e.target.value)}
                placeholder="Value"
                className="flex-1"
              />
              <label className="flex items-center gap-1 text-xs">
                <Checkbox
                  disabled={disabled}
                  checked={choice.isDefault === true}
                  onCheckedChange={(v) => updateChoice(index, 'isDefault', v === true)}
                />
                Default
              </label>
              <button
                type="button"
                onClick={() => removeChoice(index)}
                disabled={disabled}
                className="p-1 text-destructive hover:bg-destructive/10 rounded"
                aria-label="Remove choice"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
