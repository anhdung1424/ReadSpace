from django.contrib.postgres.operations import UnaccentExtension
from django.db import migrations


class Migration(migrations.Migration):
    """Accent-insensitive search for Vietnamese titles (e.g. "so do" -> "Số đỏ")."""

    dependencies = [("catalog", "0001_initial")]

    operations = [UnaccentExtension()]
