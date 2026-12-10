import fs from 'fs';
import { Request, Response } from 'express';
import { resolveWorkspaceScope } from '../utils/workspaceScope';
import { PropertyService } from '../services/property.service';
import { AgentService } from '../services/agent.service';
import { GoogleDriveService } from '../services/googleDrive.service';
import { GmailService } from '../services/gmail.service';
import { config } from '../config';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import logger from '../utils/logger';
import {
  buildGeneralAreaAddress,
  canViewHiddenAddress,
  isListingAddressHidden,
  redactHiddenPropertyAddress,
} from '../utils/addressPrivacy';
import type { ApiResponse, PaginatedResponse } from '../types/api';

export class PropertyController {
  /**
   * GET /api/properties
   */
  public static async listProperties(
    req: Request,
    res: Response<PaginatedResponse>
  ): Promise<void> {
    try {
      const {
        city,
        district,
        propertyType,
        transactionType,
        minPrice,
        maxPrice,
        beds,
        baths,
        furnishing,
        parking,
        banks,
        north,
        south,
        east,
        west,
        sortBy,
        status,
        standardStatus,
        agentId,
        list_agent_key,
        listAgentKey,
        search,
        page,
        limit,
        $filter,
        $select,
        $expand,
        $top,
        $skip,
        $orderby,
      } = req.query;

      const isPublicView = req.query.publicView === 'true';
      const scope = resolveWorkspaceScope((req as AuthenticatedRequest).user);
      const authenticatedRole = scope.role === 'public' ? undefined : scope.role;
      const userRole = isPublicView ? 'client' : authenticatedRole;
      const authenticatedUserId = scope.userId || undefined;
      const effectiveAgentId = isPublicView
        ? (agentId || list_agent_key || listAgentKey) as string | undefined
        : (agentId || list_agent_key || listAgentKey || (userRole === 'agent' ? authenticatedUserId : undefined)) as string | undefined;

      const result = await PropertyService.findProperties(
        {
          brokerId: !isPublicView && !scope.isAdmin && !scope.isAgent ? (scope.brokerId || undefined) : undefined,
          city: city as string,
          district: district as string,
          propertyType: propertyType as string,
          transactionType: transactionType as string,
          minPrice: minPrice ? Number(minPrice) : undefined,
          maxPrice: maxPrice ? Number(maxPrice) : undefined,
          beds: beds !== undefined ? (beds as string) : undefined,
          baths: baths ? Number(baths) : undefined,
          furnishing: furnishing as string,
          parking: parking !== undefined ? Number(parking) : undefined,
          banks: banks ? String(banks).split(',').map((b) => b.trim()).filter(Boolean) : undefined,
          north: north !== undefined ? Number(north) : undefined,
          south: south !== undefined ? Number(south) : undefined,
          east: east !== undefined ? Number(east) : undefined,
          west: west !== undefined ? Number(west) : undefined,
          sortBy: sortBy as any,
          status: status as string,
          standardStatus: isPublicView ? 'Active' : (standardStatus as string),
          agentId: effectiveAgentId,
          list_agent_key: effectiveAgentId,
          listAgentKey: effectiveAgentId,
          search: search as string,
          page: page ? Number(page) : undefined,
          limit: limit ? Number(limit) : undefined,
          $filter: $filter as string,
          $select: $select as string,
          $expand: $expand as string,
          $top: $top ? Number($top) : undefined,
          $skip: $skip ? Number($skip) : undefined,
          $orderby: $orderby as string,
        },
        userRole,
        authenticatedUserId
      );

      const safeProperties = Array.isArray(result.properties)
        ? result.properties.map((item) => redactHiddenPropertyAddress(item, authenticatedRole))
        : result.properties;

      if (typeof res.set === 'function') {
        if (isPublicView && !canViewHiddenAddress(authenticatedRole)) {
          res.set('Cache-Control', 'public, max-age=30, stale-while-revalidate=120');
        } else if (isPublicView) {
          res.set('Cache-Control', 'private, no-store');
        }
      }

      res.status(200).json({
        success: true,
        data: safeProperties,
        page: result.page,
        limit: result.limit,
        total: result.total,
        totalPages: result.totalPages,
        message: 'Properties retrieved successfully.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to retrieve properties.',
        timestamp: new Date().toISOString(),
      } as any);
    }
  }

  /**
   * GET /api/properties/count
   */
  public static async countProperties(req: Request, res: Response) {
    try {
      const isPublicView = req.query.publicView === 'true';
      const userRole = isPublicView ? 'client' : (req as AuthenticatedRequest).user?.role;
      const userId = (req as AuthenticatedRequest).user?.id;
      const count = await PropertyService.countProperties(req.query, userRole, userId);
      res.status(200).json({ success: true, count });
    } catch (err: any) {
      res.status(500).json({ success: false, error: err.message || 'Failed to count properties.' });
    }
  }

  /**
   * GET /api/properties/:id
   */
  public static async getProperty(
    req: Request,
    res: Response<ApiResponse>
  ): Promise<void> {
    try {
      const id = String(req.params.id);
      const expand = (req.query.$expand as string) || (req.query.expand as string);
      const isPublicView = req.query.publicView === 'true';
      const authenticatedRole = (req as AuthenticatedRequest).user?.role;
      const userRole = isPublicView ? 'client' : authenticatedRole;
      const userId = (req as AuthenticatedRequest).user?.id;

      const property = await PropertyService.findPropertyById(id, expand, userRole, userId);

      const propStatus = property ? (property.standardStatus ?? (property as any).standard_status) : null;
      if (!property || (isPublicView && propStatus !== 'Active')) {
        res.status(404).json({
          success: false,
          error: `Property with id '${id}' not found.`,
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const safeProperty = redactHiddenPropertyAddress(property, authenticatedRole);

      res.status(200).json({
        success: true,
        data: safeProperty,
        message: 'Property details retrieved.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Error fetching property details.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * POST /api/properties
   */
  public static async createProperty(
    req: AuthenticatedRequest,
    res: Response<ApiResponse>
  ): Promise<void> {
    try {
      const { title, price } = req.body;

      if (!title || price === undefined) {
        res.status(400).json({
          success: false,
          error: 'Title and price are required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const userId = req.user?.id;
      const userRole = req.user?.role;

      // Unverified or missing agent profiles cannot create listings; verified agents either publish directly (can_create_listings=true) or submit for broker approval
      if (userRole === 'agent') {
        const agentProfile = userId ? await AgentService.getAgentById(userId) : null;
        if (!agentProfile || agentProfile.verification_status !== 'VERIFIED') {
          res.status(403).json({
            success: false,
            error: 'Forbidden: Agents cannot create property listings (verified or unverified). Creation is restricted to authorized brokers and administrators.',
            timestamp: new Date().toISOString(),
          });
          return;
        }
      }

      const created = await PropertyService.createProperty(req.body, userId, userRole);

      res.status(201).json({
        success: true,
        data: created,
        message: 'Property listing created successfully.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: err.message || 'Could not create property.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * PUT /api/properties/:id
   */
  public static async updateProperty(
    req: AuthenticatedRequest,
    res: Response<ApiResponse>
  ): Promise<void> {
    try {
      const id = String(req.params.id);
      const userId = req.user?.id;
      const userRole = req.user?.role;

      const updated = await PropertyService.updateProperty(id, req.body, userId, userRole);

      if (!updated) {
        res.status(404).json({
          success: false,
          error: `Property with id '${id}' not found.`,
          timestamp: new Date().toISOString(),
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: updated,
        message: 'Property listing updated successfully.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      const statusCode = err.message?.startsWith('Forbidden') ? 403 : 400;
      res.status(statusCode).json({
        success: false,
        error: err.message || 'Could not update property.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * POST /api/properties/:id/media
   */
  public static async uploadMedia(
    req: AuthenticatedRequest,
    res: Response<ApiResponse>
  ): Promise<void> {
    const files = (req.files as Express.Multer.File[]) || [];
    try {
      const propertyId = String(req.params.id);
      const category = (req.body.category as any) || 'Photos';
      const userId = req.user?.id;
      const userRole = req.user?.role;

      if (!files || files.length === 0) {
        res.status(400).json({
          success: false,
          error: 'No files provided for upload.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      if (propertyId === 'general') {
        if (userRole === 'agent') {
          res.status(403).json({
            success: false,
            error: 'Forbidden: Agents cannot upload media to general staging folders.',
            timestamp: new Date().toISOString(),
          });
          return;
        }
      } else {
        const property = await PropertyService.findPropertyById(propertyId, undefined, userRole, userId);
        if (!property) {
          res.status(404).json({
            success: false,
            error: `Property with id '${propertyId}' not found.`,
            timestamp: new Date().toISOString(),
          });
          return;
        }
        if (userRole === 'agent') {
          const assignedAgentId = property.listAgentKey || property.agentId || property.createdBy;
          if (!assignedAgentId || assignedAgentId !== userId) {
            res.status(403).json({
              success: false,
              error: 'Forbidden: You can only upload media for properties assigned to you.',
              timestamp: new Date().toISOString(),
            });
            return;
          }
        } else if (userRole === 'broker') {
          await PropertyService.assertCanModifyProperty(property, userId, userRole, 'modify');
        }
      }

      const results = [];
      for (const file of files) {
        const result = await GoogleDriveService.uploadListingFile(propertyId, file, category);
        results.push(result);
      }

      res.status(200).json({
        success: true,
        data: results,
        message: `Successfully uploaded ${results.length} file(s).`,
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      const statusCode = err.message?.startsWith('Forbidden') ? 403 : 500;
      res.status(statusCode).json({
        success: false,
        error: err.message || 'Error uploading media.',
        timestamp: new Date().toISOString(),
      });
    } finally {
      // Remove temporary disk files created by multer.diskStorage
      for (const file of files) {
        if (file.path && fs.existsSync(file.path)) {
          try {
            fs.unlinkSync(file.path);
          } catch (cleanupErr: any) {
            logger.warn('[PropertyController] Temp file cleanup warning:', file.path);
          }
        }
      }
    }
  }

  /**
   * DELETE /api/properties/:id
   */
  public static async deleteProperty(
    req: AuthenticatedRequest,
    res: Response<ApiResponse>
  ): Promise<void> {
    try {
      const id = String(req.params.id);
      const userId = req.user?.id;
      const userRole = req.user?.role;
      const deleted = await PropertyService.deleteProperty(id, userId, userRole);

      if (!deleted) {
        res.status(404).json({
          success: false,
          error: `Property with id '${id}' not found.`,
          timestamp: new Date().toISOString(),
        });
        return;
      }

      res.status(200).json({
        success: true,
        message: 'Property listing deleted successfully.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      const statusCode = err.message?.startsWith('Forbidden') ? 403 : 500;
      res.status(statusCode).json({
        success: false,
        error: err.message || 'Could not delete property.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * POST /api/properties/:id/propose-edit
   * Proposes modifications to an assigned property listing (Agent only)
   */
  public static async proposeEdit(
    req: AuthenticatedRequest,
    res: Response<ApiResponse>
  ): Promise<void> {
    try {
      const propertyId = String(req.params.id);
      const agentId = req.user?.id;

      if (!agentId) {
        res.status(401).json({
          success: false,
          error: 'Unauthorized: User session required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const proposal = await PropertyService.proposeEdit(propertyId, agentId, {
        proposedChanges: req.body.proposedChanges,
        agentNotes: req.body.agentNotes,
      });

      res.status(201).json({
        success: true,
        data: proposal,
        message: 'Property edit proposal submitted successfully for broker review.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      const isConflict = err.message?.includes('Conflict');
      const isForbidden = err.message?.startsWith('Forbidden');
      const statusCode = isConflict ? 409 : isForbidden ? 403 : 400;

      res.status(statusCode).json({
        success: false,
        error: err.message || 'Could not submit property edit proposal.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * GET /api/properties/edit-requests
   * Lists edit requests with filtering
   */
  public static async getEditRequests(
    req: AuthenticatedRequest,
    res: Response<PaginatedResponse>
  ): Promise<void> {
    try {
      const { status, propertyId, agentId, page, limit } = req.query;
      const userRole = req.user?.role;
      const userId = req.user?.id;

      // If caller is an agent, restrict query strictly to their own requests
      const effectiveAgentId = userRole === 'agent' ? userId : (agentId as string);

      const result = await PropertyService.getEditRequests({
        status: status as string,
        propertyId: propertyId as string,
        agentId: effectiveAgentId,
        page: page ? Number(page) : undefined,
        limit: limit ? Number(limit) : undefined,
      });

      res.status(200).json({
        success: true,
        data: result.requests,
        page: result.page,
        limit: result.limit,
        total: result.total,
        totalPages: result.totalPages,
        message: 'Edit requests retrieved successfully.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Failed to retrieve edit requests.',
        timestamp: new Date().toISOString(),
      } as any);
    }
  }

  /**
   * GET /api/properties/edit-requests/:requestId
   * Retrieves single edit request with details
   */
  public static async getEditRequestById(
    req: AuthenticatedRequest,
    res: Response<ApiResponse>
  ): Promise<void> {
    try {
      const requestId = String(req.params.requestId);
      const userId = req.user?.id;
      const userRole = req.user?.role;

      const request = await PropertyService.getEditRequestById(requestId, userId, userRole);

      if (!request) {
        res.status(404).json({
          success: false,
          error: `Edit request with id '${requestId}' not found.`,
          timestamp: new Date().toISOString(),
        });
        return;
      }

      res.status(200).json({
        success: true,
        data: request,
        message: 'Edit request retrieved successfully.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      const statusCode = err.message?.startsWith('Forbidden') ? 403 : 500;
      res.status(statusCode).json({
        success: false,
        error: err.message || 'Error fetching edit request.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * POST /api/properties/edit-requests/:requestId/approve
   * Approves an edit request and atomically updates live listing (Broker/Admin)
   */
  public static async approveEditRequest(
    req: AuthenticatedRequest,
    res: Response<ApiResponse>
  ): Promise<void> {
    try {
      const requestId = String(req.params.requestId);
      const brokerId = req.user?.id;

      if (!brokerId) {
        res.status(401).json({
          success: false,
          error: 'Unauthorized: User session required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const result = await PropertyService.approveEditRequest(
        requestId,
        brokerId,
        req.body.reviewNotes
      );

      res.status(200).json({
        success: true,
        data: result,
        message: 'Property edit request approved and published successfully.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: err.message || 'Could not approve edit request.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * POST /api/properties/edit-requests/:requestId/reject
   * Rejects an edit request with required remarks (Broker/Admin)
   */
  public static async rejectEditRequest(
    req: AuthenticatedRequest,
    res: Response<ApiResponse>
  ): Promise<void> {
    try {
      const requestId = String(req.params.requestId);
      const brokerId = req.user?.id;
      const { rejectionReason } = req.body;

      if (!brokerId) {
        res.status(401).json({
          success: false,
          error: 'Unauthorized: User session required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      if (!rejectionReason || !rejectionReason.trim()) {
        res.status(400).json({
          success: false,
          error: 'Rejection reason is required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const result = await PropertyService.rejectEditRequest(
        requestId,
        brokerId,
        rejectionReason
      );

      res.status(200).json({
        success: true,
        data: result,
        message: 'Property edit request rejected successfully.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: err.message || 'Could not reject edit request.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * POST /api/properties/edit-requests/:requestId/cancel
   * Cancels a pending edit request (Agent)
   */
  public static async cancelEditRequest(
    req: AuthenticatedRequest,
    res: Response<ApiResponse>
  ): Promise<void> {
    try {
      const requestId = String(req.params.requestId);
      const agentId = req.user?.id;

      if (!agentId) {
        res.status(401).json({
          success: false,
          error: 'Unauthorized: User session required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const result = await PropertyService.cancelEditRequest(requestId, agentId);

      res.status(200).json({
        success: true,
        data: result,
        message: 'Property edit request cancelled successfully.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(400).json({
        success: false,
        error: err.message || 'Could not cancel edit request.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * PATCH /api/properties/:id/accept-assignment
   * Assigned agent accepts listing assignment (or Admin)
   */
  public static async acceptAssignment(
    req: AuthenticatedRequest,
    res: Response<ApiResponse>
  ): Promise<void> {
    try {
      const propertyId = String(req.params.id);
      const userId = req.user?.id;
      const role = req.user?.role;

      if (!userId) {
        res.status(401).json({
          success: false,
          error: 'Unauthorized: User session required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const result = await PropertyService.acceptAssignment(propertyId, userId, role);

      res.status(200).json({
        success: true,
        data: result,
        message: 'Property assignment accepted. Listing is now Active and published.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(err.message?.includes('Forbidden') ? 403 : 400).json({
        success: false,
        error: err.message || 'Could not accept property assignment.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * PATCH /api/properties/:id/decline-assignment
   * Assigned agent declines listing assignment
   */
  public static async declineAssignment(
    req: AuthenticatedRequest,
    res: Response<ApiResponse>
  ): Promise<void> {
    try {
      const propertyId = String(req.params.id);
      const userId = req.user?.id;
      const role = req.user?.role;
      const reason = req.body?.reason;

      if (!userId) {
        res.status(401).json({
          success: false,
          error: 'Unauthorized: User session required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const result = await PropertyService.declineAssignment(propertyId, userId, reason, role);

      res.status(200).json({
        success: true,
        data: result,
        message: 'Property assignment declined. Broker notified for action.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(err.message?.includes('Forbidden') ? 403 : 400).json({
        success: false,
        error: err.message || 'Could not decline property assignment.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * PATCH /api/properties/:id/reassign-agent
   * Broker or Admin reassigns property to a different agent
   */
  public static async reassignAgent(
    req: AuthenticatedRequest,
    res: Response<ApiResponse>
  ): Promise<void> {
    try {
      const propertyId = String(req.params.id);
      const userId = req.user?.id;
      const newAgentId = req.body?.newAgentId || req.body?.agentId;

      if (!userId) {
        res.status(401).json({
          success: false,
          error: 'Unauthorized: User session required.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      if (!newAgentId) {
        res.status(400).json({
          success: false,
          error: 'newAgentId is required in request body.',
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const result = await PropertyService.reassignAgent(propertyId, userId, newAgentId, req.user?.role);

      res.status(200).json({
        success: true,
        data: result,
        message: 'Property listing reassigned. Confirmation pending from new agent.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(err.message?.startsWith('Forbidden') ? 403 : 400).json({
        success: false,
        error: err.message || 'Could not reassign property agent.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * POST /api/properties/:id/share-email
   * Public endpoint (optionalAuth + rate-limited) to dispatch property share emails asynchronously.
   */
  public static async shareListingEmail(
    req: AuthenticatedRequest,
    res: Response<ApiResponse>
  ): Promise<void> {
    try {
      const id = String(req.params.id);
      const { recipients, idempotency_key, optional_note } = req.body;

      const property: any = await PropertyService.findPropertyById(id, undefined, req.user?.role, req.user?.id);
      const isPrivileged = req.user?.role === 'broker' || req.user?.role === 'admin';
      const propStatus = property ? (property.standardStatus ?? property.standard_status) : null;
      if (!property || (!isPrivileged && propStatus !== 'Active')) {
        res.status(404).json({
          success: false,
          error: `Property with id '${id}' not found.`,
          timestamp: new Date().toISOString(),
        });
        return;
      }

      const clientBase = Array.isArray(config.clientOrigin) ? config.clientOrigin[0] : config.clientOrigin;
      const origin = clientBase || 'http://localhost:5173';
      const listingUrl = `${origin.replace(/\/+$/, '')}/properties/${encodeURIComponent(id)}?utm_source=email_share&utm_medium=share`;

      const rawPrice = property.price_raw ?? property.price;
      const formattedPrice =
        property.formattedPrice ||
        (typeof rawPrice === 'number' && rawPrice > 0 ? `₱ ${rawPrice.toLocaleString('en-PH')}` : String(rawPrice || 'Price on Request'));
      const address = isListingAddressHidden(property)
        ? buildGeneralAreaAddress(property)
        : [property.address || property.unparsed_address, property.city, property.province || property.state_or_province]
            .filter(Boolean)
            .join(', ') || 'Philippines';
      const beds = property.bedrooms_total ?? property.beds;
      const baths = property.bathrooms_total_integer ?? property.baths;
      const area = property.living_area ?? property.sqm ?? property.floor_area;
      const specs = [
        beds != null ? `${beds} Beds` : null,
        baths != null ? `${baths} Baths` : null,
        area != null ? `${area} sqm` : null,
      ]
        .filter(Boolean)
        .join(' | ');
      const heroImageUrl =
        (Array.isArray(property.images) && property.images[0]) ||
        (Array.isArray(property.property_images) && property.property_images[0]?.image_url) ||
        property.mainImage ||
        property.image;

      // Dispatch asynchronously so the HTTP 202 response returns immediately
      setImmediate(() => {
        GmailService.sendShareListingEmail(recipients, idempotency_key, {
          propertyId: id,
          propertyTitle: property.title || property.listing_title || 'Featured Property',
          price: formattedPrice,
          address,
          specs,
          heroImageUrl,
          listingUrl,
          optionalNote: optional_note,
        }).catch((err) => {
          logger.error(`[PropertyController] Async shareListingEmail failed for ${id}:`, err);
        });
      });

      res.status(202).json({
        success: true,
        data: { accepted: true, recipientCount: recipients.length },
        message: 'Listing share emails queued for delivery.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(500).json({
        success: false,
        error: err.message || 'Could not queue share email.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * PATCH /api/properties/:id/reserve
   * Marks a property as Reserved (Active Under Contract) and unpublishes it.
   */
  public static async reserveProperty(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const id = String(req.params.id || '');
      const updated = await PropertyService.reserveProperty(id, {
        userId: req.user?.id,
        userRole: req.user?.role,
      });

      res.status(200).json({
        success: true,
        data: updated,
        message: 'Property marked as Reserved and unpublished from public listings.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(err?.statusCode || 400).json({
        success: false,
        error: err.message || 'Failed to reserve property.',
        timestamp: new Date().toISOString(),
      });
    }
  }

  /**
   * POST /api/properties/:id/mark-sold
   * Marks a property as Sold (Closed), unpublishes it, and records a COMPLETED sale
   * with TCP, Developer, Client, and Proof of Transaction.
   */
  public static async markPropertySold(req: AuthenticatedRequest, res: Response<ApiResponse>): Promise<void> {
    try {
      const id = String(req.params.id || '');
      const result = await PropertyService.markPropertySold(id, req.body, {
        userId: req.user?.id,
        userRole: req.user?.role,
      });

      res.status(200).json({
        success: true,
        data: result,
        message: 'Property marked as Sold, unpublished, and transaction recorded.',
        timestamp: new Date().toISOString(),
      });
    } catch (err: any) {
      res.status(err?.statusCode || 400).json({
        success: false,
        error: err.message || 'Failed to mark property as Sold.',
        timestamp: new Date().toISOString(),
      });
    }
  }
}

export default PropertyController;
