import { useMemo } from 'react';
import { TextField } from './TextField';
import { TextareaField } from './TextareaField';
import { RichTextField } from './RichTextField';
import { ImageField } from './ImageField';
import { GalleryField } from './GalleryField';
import { RelationshipField } from './RelationshipField';
import { RepeaterField } from './RepeaterField';
import { FlexibleContentField } from './FlexibleContentField';
import { GroupField } from './GroupField';
import { SelectField } from './SelectField';
import { DatePickerField } from './DatePickerField';
import { ColorPickerField } from './ColorPickerField';
import { CodeField } from './CodeField';
import { LinkField } from './LinkField';
import { FileField } from './FileField';
import { TaxonomyField } from './TaxonomyField';
import { IconPickerField } from './IconPickerField';

export interface FieldRendererProps {
  fieldType: string;
  fieldName: string;
  label: string;
  value: unknown;
  config: Record<string, unknown>;
  onChange: (value: unknown) => void;
  required?: boolean;
  disabled?: boolean;
}

/**
 * Dispatcher that renders the correct field editor component based on
 * field type.
 */
export function FieldRenderer(props: FieldRendererProps): React.ReactElement | null {
  const { fieldType, fieldName, label, value, config, onChange, required, disabled } = props;

  const builtin: Record<string, React.ComponentType<FieldRendererProps>> = useMemo(
    () => ({
      text: TextField,
      textarea: TextareaField,
      email: TextField,
      url: TextField,
      password: TextField,
      number: TextField,
      rich_text: RichTextField,
      wysiwyg: RichTextField,
      image: ImageField,
      gallery: GalleryField,
      file: FileField,
      relationship: RelationshipField,
      post_object: RelationshipField,
      page_link: LinkField,
      taxonomy: TaxonomyField,
      taxonomy_term: TaxonomyField,
      repeater: RepeaterField,
      flexible_content: FlexibleContentField,
      group: GroupField,
      select: SelectField,
      multiselect: SelectField,
      radio: SelectField,
      checkbox: SelectField,
      checkbox_group: SelectField,
      date_picker: DatePickerField,
      date_time_picker: DatePickerField,
      time_picker: DatePickerField,
      color_picker: ColorPickerField,
      code: CodeField,
      google_map: LinkField,
      link: LinkField,
      true_false: SelectField,
      boolean: SelectField,
      icon_picker: IconPickerField,
    }),
    []
  );

  const Component = builtin[fieldType];

  if (!Component) {
    return null;
  }

  return (
    <Component
      fieldType={fieldType}
      fieldName={fieldName}
      label={label}
      value={value}
      config={config}
      onChange={onChange}
      required={required}
      disabled={disabled}
    />
  );
}
