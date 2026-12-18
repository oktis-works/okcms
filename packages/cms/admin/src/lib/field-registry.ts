/**
 * Field Registry — central Field type builder (ACF-inspired).
 *
 * Each type declares: identifier, label, category, description, icon,
 * default settings, validation schema (zod), whether it supports subfields,
 * conditions, max nesting depth and return behavior.
 *
 * Single source of truth for field types.
 */

import { z } from 'zod';

export const FIELD_CATEGORIES = [
  { id: 'basic', label: 'Basic' },
  { id: 'choice', label: 'Choice' },
  { id: 'content', label: 'Content' },
  { id: 'jquery', label: 'jQuery' },
  { id: 'relational', label: 'Relational' },
  { id: 'layout', label: 'Layout' },
] as const;

export type FieldCategory = (typeof FIELD_CATEGORIES)[number]['id'];

export const COMMON_SETTINGS_SECTIONS = [
  'general',
  'validation',
  'presentation',
  'conditionalLogic',
] as const;

export type CommonSettingsSection = (typeof COMMON_SETTINGS_SECTIONS)[number];

export interface FieldDefinition {
  type: string;
  label: string;
  category: FieldCategory;
  description: string;
  icon: string;
  defaultSettings: Record<string, unknown>;
  settingsSchema: z.ZodTypeAny;
  supportsChildren: boolean;
  supportsConditions: boolean;
  maxNestingDepth?: number;
  dataReturnFormat: 'value' | 'array' | 'object' | 'file' | 'mixed';
  commonSections: readonly CommonSettingsSection[];
}

type DefOpts = {
  supportsChildren?: boolean;
  supportsConditions?: boolean;
  maxNestingDepth?: number;
  dataReturnFormat?: FieldDefinition['dataReturnFormat'];
  commonSections?: CommonSettingsSection[];
};

function def(
  type: string,
  label: string,
  category: FieldCategory,
  description: string,
  icon: string,
  defaultSettings: Record<string, unknown>,
  settingsSchema: z.ZodTypeAny,
  opts: DefOpts = {},
): FieldDefinition {
  return {
    type,
    label,
    category,
    description,
    icon,
    defaultSettings,
    settingsSchema,
    supportsChildren: opts.supportsChildren ?? false,
    supportsConditions: opts.supportsConditions ?? false,
    maxNestingDepth: opts.maxNestingDepth,
    dataReturnFormat: opts.dataReturnFormat ?? 'value',
    commonSections: opts.commonSections ?? COMMON_SETTINGS_SECTIONS,
  };
}

// ---------------------------------------------------------------------------
// Basic
// ---------------------------------------------------------------------------

const textSchema = z.object({
  defaultValue: z.string().default(''),
  placeholder: z.string().default(''),
  prepend: z.string().default(''),
  append: z.string().default(''),
  characterLimit: z.boolean().default(false),
  maximumLength: z.number().int().nonnegative().optional(),
  minimumLength: z.number().int().nonnegative().optional(),
});

const textareaSchema = z.object({
  defaultValue: z.string().default(''),
  placeholder: z.string().default(''),
  rows: z.number().int().nonnegative().default(4),
  newLines: z.enum(['wp_auto_p', 'br', 'nl2br', 'preserve']).default('wp_auto_p'),
  characterLimit: z.boolean().default(false),
  maximumLength: z.number().int().nonnegative().optional(),
  minimumLength: z.number().int().nonnegative().optional(),
});

const numberSchema = z.object({
  defaultValue: z.number().optional(),
  placeholder: z.string().default(''),
  minimumValue: z.number().optional(),
  maximumValue: z.number().optional(),
  stepSize: z.number().default(1),
  prepend: z.string().default(''),
  append: z.string().default(''),
});

const rangeSchema = z.object({
  defaultValue: z.number().optional(),
  minimumValue: z.number().default(0),
  maximumValue: z.number().default(100),
  stepSize: z.number().default(1),
  prepend: z.string().default(''),
  append: z.string().default(''),
});

const emailSchema = z.object({
  defaultValue: z.string().default(''),
  placeholder: z.string().default(''),
  prepend: z.string().default(''),
  append: z.string().default(''),
});

const urlSchema = z.object({
  defaultValue: z.string().default(''),
  placeholder: z.string().default(''),
  prepend: z.string().default(''),
  append: z.string().default(''),
});

const passwordSchema = z.object({
  placeholder: z.string().default(''),
  characterLimit: z.boolean().default(false),
  minimumLength: z.number().int().nonnegative().optional(),
  maximumLength: z.number().int().nonnegative().optional(),
});

// ---------------------------------------------------------------------------
// Choice
// ---------------------------------------------------------------------------

const choiceItemSchema = z.object({
  label: z.string().min(1),
  value: z.string().min(1),
  isDefault: z.boolean().default(false),
});

const selectSchema = z.object({
  choices: z.array(choiceItemSchema).default([]),
  defaultValue: z.string().default(''),
  allowNull: z.boolean().default(false),
  multiple: z.boolean().default(false),
  ui: z.enum(['select', 'radio']).default('select'),
  placeholder: z.string().default(''),
  returnFormat: z.enum(['value', 'label', 'both']).default('value'),
  selectSize: z.number().int().nonnegative().optional(),
});

const checkboxSchema = z.object({
  choices: z.array(choiceItemSchema).default([]),
  defaultValue: z.array(z.string()).default([]),
  layout: z.enum(['vertical', 'horizontal']).default('vertical'),
  toggle: z.boolean().default(false),
  allowCustom: z.boolean().default(false),
  saveCustom: z.boolean().default(false),
  returnFormat: z.enum(['value', 'label', 'both']).default('value'),
});

const radioSchema = z.object({
  choices: z.array(choiceItemSchema).default([]),
  defaultValue: z.string().default(''),
  layout: z.enum(['vertical', 'horizontal']).default('vertical'),
  otherChoice: z.boolean().default(false),
  saveOther: z.boolean().default(false),
  returnFormat: z.enum(['value', 'label', 'both']).default('value'),
});

const buttonGroupSchema = z.object({
  choices: z.array(choiceItemSchema).default([]),
  defaultValue: z.string().default(''),
  layout: z.enum(['vertical', 'horizontal']).default('horizontal'),
  allowNull: z.boolean().default(false),
  returnFormat: z.enum(['value', 'label', 'both']).default('value'),
});

const trueFalseSchema = z.object({
  message: z.string().default(''),
  defaultValue: z.boolean().default(false),
  ui: z.boolean().default(false),
  uiOnText: z.string().default('Yes'),
  uiOffText: z.string().default('No'),
});

// ---------------------------------------------------------------------------
// Content
// ---------------------------------------------------------------------------

const imageSchema = z.object({
  returnFormat: z.enum(['array', 'url', 'id']).default('array'),
  previewSize: z.string().default('thumbnail'),
  library: z.enum(['all', 'image']).default('all'),
  minimumWidth: z.number().int().nonnegative().optional(),
  minimumHeight: z.number().int().nonnegative().optional(),
  maximumWidth: z.number().int().nonnegative().optional(),
  maximumHeight: z.number().int().nonnegative().optional(),
  minimumFileSize: z.number().int().nonnegative().optional(),
  maximumFileSize: z.number().int().nonnegative().optional(),
  allowedFileTypes: z.array(z.string()).default([]),
});

const fileSchema = z.object({
  returnFormat: z.enum(['array', 'url', 'id']).default('array'),
  library: z.enum(['all']).default('all'),
  minimumFileSize: z.number().int().nonnegative().optional(),
  maximumFileSize: z.number().int().nonnegative().optional(),
  allowedFileTypes: z.array(z.string()).default([]),
});

const oembedSchema = z.object({
  width: z.number().int().nonnegative().optional(),
  height: z.number().int().nonnegative().optional(),
});

const wysiwygSchema = z.object({
  tabs: z.enum(['all', 'visual', 'text']).default('all'),
  toolbar: z.enum(['full', 'basic']).default('full'),
  mediaUpload: z.boolean().default(true),
  delayInitialization: z.boolean().default(false),
});

const gallerySchema = z.object({
  returnFormat: z.enum(['array', 'url', 'id']).default('array'),
  previewSize: z.string().default('thumbnail'),
  library: z.enum(['all', 'image']).default('all'),
  minimum: z.number().int().nonnegative().optional(),
  maximum: z.number().int().nonnegative().optional(),
  minimumWidth: z.number().int().nonnegative().optional(),
  minimumHeight: z.number().int().nonnegative().optional(),
  maximumWidth: z.number().int().nonnegative().optional(),
  maximumHeight: z.number().int().nonnegative().optional(),
  minimumFileSize: z.number().int().nonnegative().optional(),
  maximumFileSize: z.number().int().nonnegative().optional(),
  allowedFileTypes: z.array(z.string()).default([]),
});

// ---------------------------------------------------------------------------
// jQuery
// ---------------------------------------------------------------------------

const colorPickerSchema = z.object({
  defaultValue: z.string().default(''),
  enableOpacity: z.boolean().default(false),
  returnFormat: z.enum(['hex', 'hexrgba', 'rgb']).default('hex'),
});

const datePickerSchema = z.object({
  displayFormat: z.string().default('F j, Y'),
  returnFormat: z.enum(['Ymd', 'F j, Y', 'Y-m-d', 'd/m/Y', 'm/d/Y']).default('Y-m-d'),
  firstDay: z.number().int().min(0).max(6).default(0),
});

const dateTimePickerSchema = z.object({
  displayFormat: z.string().default('F j, Y g:i a'),
  returnFormat: z.enum(['Ymd H:i', 'F j, Y g:i a', 'Y-m-d H:i']).default('Y-m-d H:i'),
  firstDay: z.number().int().min(0).max(6).default(0),
});

const timePickerSchema = z.object({
  displayFormat: z.string().default('g:i a'),
  returnFormat: z.enum(['H:i', 'g:i a', 'h:i A']).default('g:i a'),
});

const googleMapSchema = z.object({
  centerLatitude: z.number().default(0),
  centerLongitude: z.number().default(0),
  zoom: z.number().int().min(0).max(20).default(12),
  height: z.number().int().nonnegative().default(400),
});

const iconPickerSchema = z.object({
  iconLibrary: z.enum(['fontawesome', 'material', 'lucide']).default('fontawesome'),
  returnFormat: z.enum(['name', 'html', 'both']).default('name'),
});

// ---------------------------------------------------------------------------
// Relational
// ---------------------------------------------------------------------------

const linkSchema = z.object({
  returnFormat: z.enum(['array', 'url']).default('array'),
  allowArchives: z.boolean().default(false),
  allowExternalUrls: z.boolean().default(true),
  allowTarget: z.boolean().default(false),
});

const pageLinkSchema = z.object({
  postType: z.string().default(''),
  allowArchives: z.boolean().default(false),
  allowTaxonomies: z.boolean().default(false),
  multiple: z.boolean().default(false),
  allowNull: z.boolean().default(false),
  allowSave: z.boolean().default(false),
});

const postObjectSchema = z.object({
  postType: z.string().default(''),
  taxonomy: z.string().default(''),
  allowNull: z.boolean().default(false),
  multiple: z.boolean().default(false),
  returnFormat: z.enum(['array', 'object', 'id']).default('object'),
  filters: z.enum(['search', 'post_type', 'none']).default('search'),
  bidirectional: z.boolean().default(false),
});

const relationshipSchema = z.object({
  postType: z.string().default(''),
  taxonomy: z.string().default(''),
  filters: z.enum(['search', 'post_type', 'none']).default('search'),
  elements: z.array(z.string()).default([]),
  minimum: z.number().int().nonnegative().optional(),
  maximum: z.number().int().nonnegative().optional(),
  returnFormat: z.enum(['array', 'object', 'id']).default('array'),
  bidirectional: z.boolean().default(false),
});

const taxonomySchema = z.object({
  taxonomy: z.string().default(''),
  fieldType: z.enum(['select', 'checkbox', 'radio', 'multi_select']).default('select'),
  allowNull: z.boolean().default(false),
  addTerm: z.boolean().default(false),
  saveTerms: z.boolean().default(false),
  loadTerms: z.boolean().default(false),
  returnFormat: z.enum(['array', 'object', 'id']).default('object'),
});

const userSchema = z.object({
  role: z.string().default(''),
  allowNull: z.boolean().default(false),
  multiple: z.boolean().default(false),
  returnFormat: z.enum(['array', 'object', 'id']).default('object'),
  bidirectional: z.boolean().default(false),
});

// ---------------------------------------------------------------------------
// Layout
// ---------------------------------------------------------------------------

const accordionSchema = z.object({
  open: z.boolean().default(false),
  multiExpand: z.boolean().default(false),
  endpoint: z.string().default(''),
});

const tabSchema = z.object({
  placement: z.enum(['top', 'bottom', 'left', 'right']).default('top'),
  endpoint: z.string().default(''),
});

const groupSchema = z.object({
  layout: z.enum(['block', 'table', 'row']).default('block'),
  returnFormat: z.enum(['array', 'block']).default('array'),
});

const repeaterSchema = z.object({
  minimumRows: z.number().int().nonnegative().optional(),
  maximumRows: z.number().int().nonnegative().optional(),
  layout: z.enum(['table', 'row', 'block']).default('table'),
  buttonLabel: z.string().default('Add row'),
  collapsed: z.boolean().default(false),
});

const flexibleContentSchema = z.object({
  buttonLabel: z.string().default('Add layout'),
  minimumLayouts: z.number().int().nonnegative().optional(),
  maximumLayouts: z.number().int().nonnegative().optional(),
});

const cloneSchema = z.object({
  fields: z.array(z.string()).default([]),
  display: z.enum(['group', 'seamless']).default('seamless'),
  prefixFieldLabels: z.boolean().default(false),
  prefixFieldNames: z.boolean().default(false),
  cloneSource: z.string().default(''),
});

// ---------------------------------------------------------------------------
// Registry
// ---------------------------------------------------------------------------

export const FIELD_REGISTRY: Record<string, FieldDefinition> = {
  // --- Basic (7) ---
  text: def('text', 'Text', 'basic', 'A single line of text.', 'Type', {
    defaultValue: '', placeholder: '', prepend: '', append: '',
    characterLimit: false, maximumLength: undefined, minimumLength: undefined,
  }, textSchema, { supportsConditions: true }),
  textarea: def('textarea', 'Textarea', 'basic', 'Multiple lines of text.', 'Type', {
    defaultValue: '', placeholder: '', rows: 4, newLines: 'wp_auto_p',
    characterLimit: false, maximumLength: undefined, minimumLength: undefined,
  }, textareaSchema, { supportsConditions: true }),
  number: def('number', 'Number', 'basic', 'A numeric field.', 'Hash', {
    defaultValue: undefined, placeholder: '', minimumValue: undefined,
    maximumValue: undefined, stepSize: 1, prepend: '', append: '',
  }, numberSchema, { supportsConditions: true }),
  range: def('range', 'Range', 'basic', 'A slider for picking a number.', 'Target', {
    defaultValue: undefined, minimumValue: 0, maximumValue: 100, stepSize: 1,
    prepend: '', append: '',
  }, rangeSchema, { supportsConditions: true }),
  email: def('email', 'Email', 'basic', 'An email address.', 'Mail', {
    defaultValue: '', placeholder: '', prepend: '', append: '',
  }, emailSchema, { supportsConditions: true }),
  url: def('url', 'URL', 'basic', 'A web address.', 'Link', {
    defaultValue: '', placeholder: '', prepend: '', append: '',
  }, urlSchema, { supportsConditions: true }),
  password: def('password', 'Password', 'basic', 'A masked password field.', 'Lock', {
    placeholder: '', characterLimit: false, minimumLength: undefined,
    maximumLength: undefined,
  }, passwordSchema, { supportsConditions: false }),

  // --- Choice (5) ---
  select: def('select', 'Select', 'choice', 'A dropdown list of choices.', 'ChevronDown', {
    choices: [], defaultValue: '', allowNull: false, multiple: false, ui: 'select',
    placeholder: '', returnFormat: 'value', selectSize: undefined,
  }, selectSchema, { supportsConditions: true }),
  checkbox: def('checkbox', 'Checkbox', 'choice', 'One or more checkboxes.', 'CheckSquare', {
    choices: [], defaultValue: [], layout: 'vertical', toggle: false,
    allowCustom: false, saveCustom: false, returnFormat: 'value',
  }, checkboxSchema, { supportsConditions: true }),
  checkboxGroup: def('checkbox_group', 'Checkbox Group', 'choice', 'Groups of checkboxes.', 'CheckSquare', {
    choices: [], defaultValue: [], layout: 'vertical', toggle: false,
    allowCustom: false, saveCustom: false, returnFormat: 'value',
  }, checkboxSchema, { supportsConditions: true }),
  radio: def('radio', 'Radio Button', 'choice', 'Single choice with radio buttons.', 'Circle', {
    choices: [], defaultValue: '', layout: 'vertical', otherChoice: false,
    saveOther: false, returnFormat: 'value',
  }, radioSchema, { supportsConditions: true }),
  buttonGroup: def('button_group', 'Button Group', 'choice', 'Choices as buttons.', 'LayoutList', {
    choices: [], defaultValue: '', layout: 'horizontal', allowNull: false,
    returnFormat: 'value',
  }, buttonGroupSchema, { supportsConditions: true }),
  trueFalse: def('true_false', 'True / False', 'choice', 'A boolean switch.', 'ToggleRight', {
    message: '', defaultValue: false, ui: false, uiOnText: 'Yes', uiOffText: 'No',
  }, trueFalseSchema, { supportsConditions: true }),

  // --- Content (5) ---
  image: def('image', 'Image', 'content', 'Upload or select an image.', 'Image', {
    returnFormat: 'array', previewSize: 'thumbnail', library: 'all',
    minimumWidth: undefined, minimumHeight: undefined, maximumWidth: undefined,
    maximumHeight: undefined, minimumFileSize: undefined, maximumFileSize: undefined,
    allowedFileTypes: [],
  }, imageSchema, { supportsConditions: false }),
  file: def('file', 'File', 'content', 'Upload or select a file.', 'File', {
    returnFormat: 'array', library: 'all', minimumFileSize: undefined,
    maximumFileSize: undefined, allowedFileTypes: [],
  }, fileSchema, { supportsConditions: false }),
  oembed: def('oembed', 'oEmbed', 'content', 'Embed content from a URL.', 'Link', {
    width: undefined, height: undefined,
  }, oembedSchema, { supportsConditions: false }),
  wysiwyg: def('wysiwyg', 'WYSIWYG Editor', 'content', 'Rich text editor.', 'FileText', {
    tabs: 'all', toolbar: 'full', mediaUpload: true, delayInitialization: false,
  }, wysiwygSchema, { supportsConditions: false }),
  richText: def('rich_text', 'Rich Text', 'content', 'Rich text editor (TipTap).', 'FileText', {
    toolbar: 'full',
  }, wysiwygSchema, { supportsConditions: false }),
  gallery: def('gallery', 'Gallery', 'content', 'Multiple images.', 'Images', {
    returnFormat: 'array', previewSize: 'thumbnail', library: 'all',
    minimum: undefined, maximum: undefined, minimumWidth: undefined,
    minimumHeight: undefined, maximumWidth: undefined, maximumHeight: undefined,
    minimumFileSize: undefined, maximumFileSize: undefined, allowedFileTypes: [],
  }, gallerySchema, { supportsConditions: false }),

  // --- jQuery (6) ---
  colorPicker: def('color_picker', 'Color Picker', 'jquery', 'Pick a color.', 'Palette', {
    defaultValue: '', enableOpacity: false, returnFormat: 'hex',
  }, colorPickerSchema, { supportsConditions: true }),
  datePicker: def('date_picker', 'Date Picker', 'jquery', 'Pick a date.', 'Calendar', {
    displayFormat: 'F j, Y', returnFormat: 'Y-m-d', firstDay: 0,
  }, datePickerSchema, { supportsConditions: true }),
  dateTimePicker: def('date_time_picker', 'Date Time Picker', 'jquery', 'Pick a date and time.', 'Clock', {
    displayFormat: 'F j, Y g:i a', returnFormat: 'Y-m-d H:i', firstDay: 0,
  }, dateTimePickerSchema, { supportsConditions: true }),
  timePicker: def('time_picker', 'Time Picker', 'jquery', 'Pick a time.', 'Clock', {
    displayFormat: 'g:i a', returnFormat: 'g:i a',
  }, timePickerSchema, { supportsConditions: true }),
  googleMap: def('google_map', 'Google Map', 'jquery', 'A Google Map picker.', 'MapPin', {
    centerLatitude: 0, centerLongitude: 0, zoom: 12, height: 400,
  }, googleMapSchema, { supportsConditions: false }),
  iconPicker: def('icon_picker', 'Icon Picker', 'jquery', 'Pick an icon.', 'Image', {
    iconLibrary: 'fontawesome', returnFormat: 'name',
  }, iconPickerSchema, { supportsConditions: false }),

  // --- Relational (6) ---
  link: def('link', 'Link', 'relational', 'Link to internal or external content.', 'Link', {
    returnFormat: 'array', allowArchives: false, allowExternalUrls: true, allowTarget: false,
  }, linkSchema, { supportsConditions: true }),
  pageLink: def('page_link', 'Page Link', 'relational', 'Link to a page.', 'FileText', {
    postType: '', allowArchives: false, allowTaxonomies: false, multiple: false,
    allowNull: false, allowSave: false,
  }, pageLinkSchema, { supportsConditions: true }),
  postObject: def('post_object', 'Post Object', 'relational', 'Select a post object.', 'FileText', {
    postType: '', taxonomy: '', allowNull: false, multiple: false,
    returnFormat: 'object', filters: 'search', bidirectional: false,
  }, postObjectSchema, { supportsConditions: true }),
  relationship: def('relationship', 'Relationship', 'relational', 'Relate to other posts.', 'Link', {
    postType: '', taxonomy: '', filters: 'search', elements: [], minimum: undefined,
    maximum: undefined, returnFormat: 'array', bidirectional: false,
  }, relationshipSchema, { supportsConditions: true }),
  taxonomy: def('taxonomy', 'Taxonomy', 'relational', 'Select taxonomy terms.', 'Tag', {
    taxonomy: '', fieldType: 'select', allowNull: false, addTerm: false,
    saveTerms: false, loadTerms: false, returnFormat: 'object',
  }, taxonomySchema, { supportsConditions: true }),
  user: def('user', 'User', 'relational', 'Select one or more users.', 'User', {
    role: '', allowNull: false, multiple: false, returnFormat: 'object',
    bidirectional: false,
  }, userSchema, { supportsConditions: true }),

  // --- Layout (6) ---
  accordion: def('accordion', 'Accordion', 'layout', 'Collapsible panels.', 'Layout', {
    open: false, multiExpand: false, endpoint: '',
  }, accordionSchema, { supportsChildren: true, maxNestingDepth: 3 }),
  tab: def('tab', 'Tab', 'layout', 'Tabbed panels.', 'LayoutList', {
    placement: 'top', endpoint: '',
  }, tabSchema, { supportsChildren: true, maxNestingDepth: 3 }),
  group: def('group', 'Group', 'layout', 'Group related fields together.', 'Folder', {
    layout: 'block', returnFormat: 'array',
  }, groupSchema, { supportsChildren: true, maxNestingDepth: 3 }),
  repeater: def('repeater', 'Repeater', 'layout', 'Repeat a set of fields.', 'Copy', {
    minimumRows: undefined, maximumRows: undefined, layout: 'table',
    buttonLabel: 'Add row', collapsed: false,
  }, repeaterSchema, { supportsChildren: true, maxNestingDepth: 3 }),
  flexibleContent: def('flexible_content', 'Flexible Content', 'layout', 'Multiple layouts with different fields.', 'Layout', {
    buttonLabel: 'Add layout', minimumLayouts: undefined, maximumLayouts: undefined,
  }, flexibleContentSchema, { supportsChildren: true, maxNestingDepth: 3 }),
  clone: def('clone', 'Clone', 'layout', 'Reuse fields from another group.', 'Copy', {
    fields: [], display: 'seamless', prefixFieldLabels: false,
    prefixFieldNames: false, cloneSource: '',
  }, cloneSchema, { supportsChildren: false }),
};

// ---------------------------------------------------------------------------
// Dynamic field types (plugins)
// ---------------------------------------------------------------------------

/**
 * Field types registered dynamically by plugins (via backend
 * GET /api/v1/field-groups/types/list). Kept separate from the static
 * FIELD_REGISTRY so core types are never mutated.
 */
const DYNAMIC_FIELD_TYPES = new Map<string, FieldDefinition>();

/**
 * Registers a plugin-provided field type so it appears in the Field Group
 * Builder selector and can be resolved by DynamicFields.
 */
export function registerDynamicFieldType(def: FieldDefinition): void {
  DYNAMIC_FIELD_TYPES.set(def.type, def);
}

/**
 * Returns all registered dynamic field types (plugins).
 */
export function getDynamicFieldTypes(): FieldDefinition[] {
  return Array.from(DYNAMIC_FIELD_TYPES.values());
}

// ---------------------------------------------------------------------------
// Lookup helpers
// ---------------------------------------------------------------------------

export function getFieldType(type: string): FieldDefinition | undefined {
  return (
    FIELD_REGISTRY[type] ??
    DYNAMIC_FIELD_TYPES.get(type) ??
    Object.values(FIELD_REGISTRY).find((f) => f.type === type)
  );
}

export function getFieldTypesByCategory(category: FieldCategory): FieldDefinition[] {
  return [...Object.values(FIELD_REGISTRY), ...getDynamicFieldTypes()].filter(
    (f) => f.category === category
  );
}

export function getAllFieldTypes(): FieldDefinition[] {
  return [...Object.values(FIELD_REGISTRY), ...getDynamicFieldTypes()];
}

export function fieldSupportsChildren(type: string): boolean {
  return !!FIELD_REGISTRY[type]?.supportsChildren;
}

export function getMaxNestingDepth(type: string): number | undefined {
  return FIELD_REGISTRY[type]?.maxNestingDepth;
}

export function getDefaultSettings(type: string): Record<string, unknown> {
  return { ...FIELD_REGISTRY[type]?.defaultSettings };
}
