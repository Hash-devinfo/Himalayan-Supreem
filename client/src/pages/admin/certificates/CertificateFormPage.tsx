import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate, useParams } from "react-router";
import { ArrowLeft, SearchX } from "lucide-react";
import { ApiError } from "../../../api/client";
import FormAlert from "../../../components/ui/FormAlert";
import Skeleton from "../../../components/ui/Skeleton";
import CertificateDetailsForm from "../../../features/admin/certificates/CertificateDetailsForm";
import CertificateImagePanel from "../../../features/admin/certificates/CertificateImagePanel";
import CertificateStatusPanel from "../../../features/admin/certificates/CertificateStatusPanel";
import { useCertificate } from "../../../features/admin/certificates/queries";
import { PanelError } from "../../../features/admin/dashboard/DashboardPanel";
import CertificateLinksPanel from "../../../features/admin/certificates/CertificateLinksPanel";

export default function CertificateFormPage() {
  const { certificateId } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const isNew = !certificateId;
  const query = useCertificate(certificateId);
  const [notice, setNotice] = useState<string | null>(
    (location.state as { notice?: string } | null)?.notice ?? null,
  );

  useEffect(() => {
    if (!notice) return;
    const id = window.setTimeout(() => setNotice(null), 6000);
    return () => window.clearTimeout(id);
  }, [notice]);

  function onSaved(id: string, created: boolean) {
    if (created) {
      navigate(`/admin/certificates/${id}`, {
        replace: true,
        state: {
          notice:
            "Certificate created. Upload its image next, then link it to products.",
        },
      });
    } else {
      setNotice("Changes saved.");
    }
  }

  const backLink = (
    <Link
      to="/admin/certificates"
      className="inline-flex items-center gap-1 text-sm text-muted transition-colors hover:text-ink">
      <ArrowLeft className="h-4 w-4" aria-hidden="true" />
      All certificates
    </Link>
  );

  if (!isNew && query.isPending) {
    return (
      <div className="mx-auto max-w-6xl space-y-4">
        {backLink}
        <Skeleton className="h-8 w-64" />
        <Skeleton className="h-96 w-full" />
      </div>
    );
  }

  if (!isNew && query.isError) {
    const notFound =
      query.error instanceof ApiError && query.error.status === 404;
    return (
      <div className="mx-auto max-w-6xl space-y-4">
        {backLink}
        {notFound ? (
          <section className="card mx-auto mt-8 max-w-md p-8 text-center">
            <SearchX
              className="mx-auto h-8 w-8 text-muted"
              aria-hidden="true"
            />
            <h1 className="mt-4 text-xl font-medium">Certificate not found</h1>
            <Link to="/admin/certificates" className="btn-primary mt-6">
              Go to certificates
            </Link>
          </section>
        ) : (
          <div className="card">
            <PanelError
              error={query.error}
              onRetry={() => void query.refetch()}
            />
          </div>
        )}
      </div>
    );
  }

  const certificate = query.data?.certificate;

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div className="space-y-3">
        {backLink}
        <h1 className="text-2xl font-medium">
          {certificate ? certificate.title : "New certificate"}
        </h1>
      </div>

      {notice && (
        <FormAlert tone="success" className="">
          {notice}
        </FormAlert>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* key: the form restarts from the saved values only when the details change,
              so uploading an image or archiving never wipes unsaved typing */}
          <CertificateDetailsForm
            key={
              certificate
                ? JSON.stringify([
                    certificate.id,
                    certificate.title,
                    certificate.issuer,
                    certificate.certificateNumber,
                    certificate.issueDate,
                    certificate.expiryDate,
                    certificate.notes,
                  ])
                : "new"
            }
            certificate={certificate}
            onSaved={onSaved}
          />
          {certificate && <CertificateLinksPanel certificate={certificate} />}
        </div>
        <div className="space-y-6">
          {certificate ? (
            <>
              <CertificateStatusPanel certificate={certificate} />
              <CertificateImagePanel certificate={certificate} />
            </>
          ) : (
            <section className="card p-4 text-sm text-muted">
              Create the certificate first, then upload its image here.
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
