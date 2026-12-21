import type { CreateProjectValues, ProjectFormErrors } from '../../types/project'
import {
  ProjectFormField,
  projectInputClassName,
  projectInputStateClass,
} from './ProjectFormField'
import { MAX_DESCRIPTION_LENGTH, MAX_PROJECT_NAME_LENGTH } from '../../utils/projectValidation'

interface ProjectDetailsFieldsProps {
  values: CreateProjectValues
  errors: ProjectFormErrors
  onChange: (field: 'name' | 'websiteUrl' | 'figmaUrl' | 'description', value: string) => void
}

export function ProjectDetailsFields({
  values,
  errors,
  onChange,
}: ProjectDetailsFieldsProps) {
  return (
    <div className="space-y-5">
      <ProjectFormField
        id="project-name"
        label="Project name"
        required
        hint={`${values.name.length}/${MAX_PROJECT_NAME_LENGTH} characters`}
        error={errors.name}
      >
        {({ id, describedBy, invalid }) => (
          <input
            id={id}
            name="projectName"
            type="text"
            autoComplete="off"
            required
            maxLength={MAX_PROJECT_NAME_LENGTH}
            value={values.name}
            onChange={(event) => onChange('name', event.target.value)}
            placeholder="e.g. Northstar Finance"
            aria-invalid={invalid}
            aria-describedby={describedBy}
            className={`${projectInputClassName} ${projectInputStateClass(invalid)}`}
          />
        )}
      </ProjectFormField>

      <ProjectFormField
        id="website-url"
        label="Website URL"
        hint="Optional when you provide a screenshot. Include http:// or https://."
        error={errors.websiteUrl}
      >
        {({ id, describedBy, invalid }) => (
          <input
            id={id}
            name="websiteUrl"
            type="text"
            inputMode="url"
            autoComplete="url"
            value={values.websiteUrl}
            onChange={(event) => onChange('websiteUrl', event.target.value)}
            placeholder="https://example.com"
            aria-invalid={invalid}
            aria-describedby={describedBy}
            className={`${projectInputClassName} ${projectInputStateClass(invalid)}`}
          />
        )}
      </ProjectFormField>

      <ProjectFormField
        id="figma-url"
        label="Figma design URL"
        hint="Optional. Use the /design/<file-key> URL and include node-id if available."
        error={errors.figmaUrl}
      >
        {({ id, describedBy, invalid }) => (
          <input
            id={id}
            name="figmaUrl"
            type="text"
            inputMode="url"
            autoComplete="off"
            value={values.figmaUrl}
            onChange={(event) => onChange('figmaUrl', event.target.value)}
            placeholder="https://www.figma.com/design/<file-key>/..."
            aria-invalid={invalid}
            aria-describedby={describedBy}
            className={`${projectInputClassName} ${projectInputStateClass(invalid)}`}
          />
        )}
      </ProjectFormField>

      <ProjectFormField
        id="project-description"
        label="Project description"
        hint={`${values.description.length}/${MAX_DESCRIPTION_LENGTH} characters (optional)`}
        error={errors.description}
      >
        {({ id, describedBy, invalid }) => (
          <textarea
            id={id}
            name="description"
            rows={4}
            maxLength={MAX_DESCRIPTION_LENGTH}
            value={values.description}
            onChange={(event) => onChange('description', event.target.value)}
            placeholder="What are you building? Add any useful context."
            aria-invalid={invalid}
            aria-describedby={describedBy}
            className={`${projectInputClassName} resize-y ${projectInputStateClass(invalid)}`}
          />
        )}
      </ProjectFormField>
    </div>
  )
}
