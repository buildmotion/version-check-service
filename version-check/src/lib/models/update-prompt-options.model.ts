/**
 * Options for displaying update prompts to users.
 */
export interface UpdatePromptOptions {
  /**
   * Title of the notification/prompt
   */
  title?: string;

  /**
   * Message explaining why an update is needed
   */
  message?: string;

  /**
   * Text for the confirm/update button
   */
  confirmButtonText?: string;

  /**
   * Text for the cancel/dismiss button
   */
  cancelButtonText?: string;

  /**
   * Whether to automatically reload the app when user confirms
   */
  autoReloadOnConfirm?: boolean;

  /**
   * Whether the prompt can be dismissed
   */
  dismissible?: boolean;

  /**
   * Severity level for the notification
   */
  severity?: 'info' | 'warning' | 'error' | 'success';
}
