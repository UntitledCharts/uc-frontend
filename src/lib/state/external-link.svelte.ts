// the outside link waiting on the leave-site confirmation; the dialog in the root layout shows it
class ExternalLink {
  url = $state("");
  open = $state(false);

  confirm = (url: string) => {
    this.url = url;
    this.open = true;
  };
}

export const externalLink = new ExternalLink();
